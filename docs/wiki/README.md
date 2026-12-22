# GitHub wiki source and publication

The pages in this directory and the engineering documents in `docs/` are the reviewed source for the Trainrug GitHub Wiki. The wiki's Home page contains a 2×2 application gallery, with navigation to setup, requirements, architecture, performance, design, security, testing, roadmap and academic submission.

- [GitHub Wiki](https://github.com/ahmershahdev/trainrug/wiki)
- [Home source](Home.md)
- [Setup source](Setup.md)
- [Sidebar source](_Sidebar.md)

Run the publication script from the repository root:

```powershell
.\scripts\publish-wiki.ps1
.\scripts\publish-wiki.ps1 -Push
```

The first command prepares a local preview. The push command publishes the sources from the clean, merged default branch after checking that it matches the remote. It mirrors the reviewed source pages and screenshots into GitHub's separate wiki Git repository using a regular non-force push.

GitHub requires an initialized wiki to be accessible via Git. If the private repository's wiki endpoint is unavailable, create the initial Home page using the repository's Wiki tab, then run the publication command. [GitHub wiki documentation](https://docs.github.com/en/communities/documenting-your-project-with-wikis/adding-or-editing-wiki-pages)

Repository and wiki visibility must remain private during development and assessment. The planned publication date is 25 July 2027, subject to academic completion, verification and owner approval.
