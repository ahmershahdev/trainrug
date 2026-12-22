import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { MongoClient, type Collection } from "mongodb";
import type { Store as RateLimitStore } from "express-rate-limit";
import { hash } from "./security";

export type Document = {
  _id: string;
  version: number;
  type: "account" | "event" | "message" | "program" | "audit" | "catalog";
  email?: string;
  sessionHashes?: string[];
  workspace?: { profile: { trainerEmail: string } };
  from?: string;
  to?: string;
  trainer?: string;
  member?: string;
  members?: string[];
};
type Enrollment = { enrolled: boolean; booked: number };
type Match = {
  email?: string;
  sessionHashes?: string;
  trainerEmail?: string;
  participant?: string;
};
function validateMatch(match: Match) {
  for (const [key, value] of Object.entries(match)) {
    if (
      !["email", "sessionHashes", "trainerEmail", "participant"].includes(
        key,
      ) ||
      (value !== undefined && typeof value !== "string")
    )
      throw new TypeError("Invalid store lookup");
  }
}
export interface Store {
  changeEnrollment(
    id: string,
    member: string,
    capacity: number,
    join: boolean,
  ): Promise<Enrollment | null>;
  rateLimitStore?(namespace: string, windowMs: number): RateLimitStore;
  get<T extends Document>(id: string): Promise<T | null>;
  find<T extends Document>(type: Document["type"], match?: Match): Promise<T[]>;
  create<T extends Document>(doc: T): Promise<boolean>;
  replace<T extends Document>(doc: T, expected: number): Promise<boolean>;
  close(): Promise<void>;
}

export class LocalStore implements Store {
  private docs: Record<string, Document> = {};
  constructor(private file?: string) {
    if (file) {
      this.file = resolve(file);
      mkdirSync(dirname(this.file), { recursive: true });
      try {
        this.docs = JSON.parse(readFileSync(this.file, "utf8"));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }
  private persist(next: Record<string, Document>) {
    if (this.file) {
      const temp = `${this.file}.tmp`;
      writeFileSync(temp, JSON.stringify(next), { mode: 0o600 });
      renameSync(temp, this.file);
    }
    this.docs = next;
  }
  async get<T extends Document>(id: string) {
    return Object.hasOwn(this.docs, id)
      ? structuredClone(this.docs[id] as T)
      : null;
  }
  async find<T extends Document>(type: Document["type"], match: Match = {}) {
    validateMatch(match);
    return structuredClone(
      Object.values(this.docs).filter(
        (d) =>
          d.type === type &&
          (match.email === undefined || d.email === match.email) &&
          (match.sessionHashes === undefined ||
            d.sessionHashes?.includes(match.sessionHashes)) &&
          (match.trainerEmail === undefined ||
            d.workspace?.profile.trainerEmail === match.trainerEmail) &&
          (match.participant === undefined ||
            [d.from, d.to, d.trainer, d.member].includes(match.participant)),
      ) as T[],
    );
  }
  async create<T extends Document>(doc: T) {
    if (
      this.docs[doc._id] ||
      (doc.email && Object.values(this.docs).some((d) => d.email === doc.email))
    )
      return false;
    this.persist({ ...this.docs, [doc._id]: structuredClone(doc) });
    return true;
  }
  async replace<T extends Document>(doc: T, expected: number) {
    if (this.docs[doc._id]?.version !== expected) return false;
    this.persist({ ...this.docs, [doc._id]: structuredClone(doc) });
    return true;
  }
  async changeEnrollment(
    id: string,
    member: string,
    capacity: number,
    join: boolean,
  ) {
    const current = this.docs[id] ?? {
      _id: id,
      type: "event" as const,
      version: 0,
      members: [],
    };
    const members = current.members ?? [];
    const enrolled = members.includes(member);
    if (enrolled === join) return { enrolled, booked: members.length };
    if (join && members.length >= capacity) return null;
    const next = join
      ? [...members, member]
      : members.filter((m) => m !== member);
    this.persist({
      ...this.docs,
      [id]: { ...current, version: current.version + 1, members: next },
    });
    return { enrolled: join, booked: next.length };
  }
  async close() {}
}

class MongoStore implements Store {
  constructor(
    private client: MongoClient,
    private collection: Collection<Document>,
    private counters: Collection<{
      _id: string;
      hits: number;
      resetTime: Date;
    }>,
  ) {}
  rateLimitStore(namespace: string, windowMs: number): RateLimitStore {
    const counters = this.counters;
    const current = (key: string) => {
      const start = Math.floor(Date.now() / windowMs) * windowMs;
      return {
        id: `${namespace}:${hash(key)}:${start}`,
        resetTime: new Date(start + windowMs),
      };
    };
    return {
      prefix: namespace,
      localKeys: false,
      async increment(key) {
        const { id, resetTime } = current(key);
        const increment = () =>
          counters.findOneAndUpdate(
            { _id: id },
            { $inc: { hits: 1 }, $setOnInsert: { resetTime } },
            { upsert: true, returnDocument: "after" },
          );
        let result;
        try {
          result = await increment();
        } catch (error) {
          if ((error as { code?: number }).code !== 11000) throw error;
          result = await increment();
        }
        if (!result) throw new Error("Rate counter unavailable");
        return { totalHits: result.hits, resetTime: result.resetTime };
      },
      async decrement(key) {
        await counters.updateOne(
          { _id: current(key).id, hits: { $gt: 0 } },
          { $inc: { hits: -1 } },
        );
      },
      async resetKey(key) {
        await counters.deleteOne({ _id: current(key).id });
      },
    };
  }
  async get<T extends Document>(id: string) {
    return (await this.collection.findOne({ _id: id })) as T | null;
  }
  async find<T extends Document>(type: Document["type"], match: Match = {}) {
    validateMatch(match);
    const { email, sessionHashes, trainerEmail, participant } = match;
    return (await this.collection
      .find({
        type,
        ...(email !== undefined ? { email } : {}),
        ...(sessionHashes !== undefined ? { sessionHashes } : {}),
        ...(trainerEmail !== undefined
          ? { "workspace.profile.trainerEmail": trainerEmail }
          : {}),
        ...(participant !== undefined
          ? {
              $or: [
                { from: participant },
                { to: participant },
                { trainer: participant },
                { member: participant },
              ],
            }
          : {}),
      })
      .toArray()) as T[];
  }
  async create<T extends Document>(doc: T) {
    try {
      await this.collection.insertOne(doc);
      return true;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return false;
      throw error;
    }
  }
  async replace<T extends Document>(doc: T, expected: number) {
    return (
      (
        await this.collection.replaceOne(
          { _id: doc._id, version: expected },
          doc,
        )
      ).modifiedCount === 1
    );
  }
  async changeEnrollment(
    id: string,
    member: string,
    capacity: number,
    join: boolean,
  ) {
    try {
      await this.collection.updateOne(
        { _id: id },
        { $setOnInsert: { type: "event", version: 0, members: [] } },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    const doc = join
      ? await this.collection.findOneAndUpdate(
          {
            _id: id,
            type: "event",
            $or: [
              { members: member },
              { $expr: { $lt: [{ $size: "$members" }, capacity] } },
            ],
          },
          { $addToSet: { members: member }, $inc: { version: 1 } },
          { returnDocument: "after" },
        )
      : await this.collection.findOneAndUpdate(
          { _id: id, type: "event" },
          { $pull: { members: member }, $inc: { version: 1 } },
          { returnDocument: "after" },
        );
    return doc
      ? { enrolled: doc.members!.includes(member), booked: doc.members!.length }
      : null;
  }
  async close() {
    await this.client.close();
  }
}

export async function connectStore(
  uri: string | undefined,
  database: string,
  localPath?: string,
): Promise<Store> {
  if (!uri) return new LocalStore(localPath);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(database);
  try {
    await db.createCollection("trainrung", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["_id", "type", "version"],
          properties: {
            _id: { bsonType: "string" },
            type: {
              enum: [
                "account",
                "event",
                "message",
                "program",
                "audit",
                "catalog",
              ],
            },
            version: { bsonType: ["int", "long", "double"], minimum: 0 },
            email: { bsonType: "string" },
            sessionHashes: { bsonType: "array", items: { bsonType: "string" } },
            members: {
              bsonType: "array",
              items: { bsonType: "string" },
              uniqueItems: true,
            },
            workspace: { bsonType: "object" },
            items: { bsonType: "array" },
          },
          oneOf: [
            {
              properties: { type: { enum: ["account"] } },
              required: [
                "email",
                "role",
                "verified",
                "password",
                "workspace",
                "sessions",
                "sessionHashes",
                "operations",
              ],
            },
            {
              properties: { type: { enum: ["event"] } },
              required: ["members"],
            },
            {
              properties: { type: { enum: ["message"] } },
              required: ["from", "to", "body", "createdAt"],
            },
            {
              properties: { type: { enum: ["program"] } },
              required: [
                "trainer",
                "member",
                "name",
                "description",
                "exercises",
                "days",
                "createdAt",
              ],
            },
            {
              properties: { type: { enum: ["audit"] } },
              required: ["actor", "action", "createdAt"],
            },
            {
              properties: { type: { enum: ["catalog"] } },
              required: ["items"],
            },
          ],
        },
      },
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 48) throw error;
  }
  const collection = db.collection<Document>("trainrung");
  await collection.createIndex(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: "string" } } },
  );
  await collection.createIndex({ type: 1, sessionHashes: 1 });
  await collection.createIndex({ type: 1 });
  await collection.createIndex({
    type: 1,
    "workspace.profile.trainerEmail": 1,
  });
  for (const field of ["from", "to", "trainer", "member"])
    await collection.createIndex({ type: 1, [field]: 1 }, { sparse: true });
  const counters = client
    .db(database)
    .collection<{ _id: string; hits: number; resetTime: Date }>(
      "rate_counters",
    );
  await counters.createIndex({ resetTime: 1 }, { expireAfterSeconds: 0 });
  return new MongoStore(client, collection, counters);
}
