param(
    [switch]$Push
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$repository = gh repo view (git -C $repoRoot remote get-url origin) --json nameWithOwner,defaultBranchRef,isPrivate | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $repository.nameWithOwner) {
    throw 'Could not resolve the GitHub repository.'
}
$repoName = $repository.nameWithOwner
if (-not $repository.isPrivate) {
    throw 'This academic wiki is intended for the private repository.'
}
if ($Push) {
    $defaultBranch = $repository.defaultBranchRef.name
    git -C $repoRoot fetch origin $defaultBranch
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify the merged default branch.' }
    $head = git -C $repoRoot rev-parse HEAD
    $reviewed = git -C $repoRoot rev-parse "origin/$defaultBranch"
    $changes = git -C $repoRoot status --porcelain -- docs public/favicon.svg scripts/publish-wiki.ps1
    if ($head -ne $reviewed -or $changes) {
        throw 'Publish the wiki from the clean, merged default branch so every source change has passed PR review.'
    }
}

$wikiUrl = "https://github.com/$repoName.wiki.git"
$wikiClone = Join-Path ([IO.Path]::GetTempPath()) ("wiki-" + [guid]::NewGuid().ToString('N'))
git clone $wikiUrl $wikiClone
$initial = $LASTEXITCODE -ne 0
if ($initial) {
    $wikiClone = Join-Path ([IO.Path]::GetTempPath()) ("wiki-" + [guid]::NewGuid().ToString('N'))
    git init -b master $wikiClone
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the wiki source directory.' }
    git -C $wikiClone remote add origin $wikiUrl
    if ($LASTEXITCODE -ne 0) { throw 'Could not configure the wiki remote.' }
}

$mapping = [ordered]@{
    'docs/wiki/Home.md' = 'Home.md'
    'docs/wiki/_Sidebar.md' = '_Sidebar.md'
    'docs/wiki/Setup.md' = 'Setup.md'
    'docs/SRS.md' = 'Requirements.md'
    'docs/ROADMAP.md' = 'Roadmap.md'
    'docs/ARCHITECTURE.md' = 'Architecture.md'
    'docs/DESIGN.md' = 'Design.md'
    'docs/PERFORMANCE.md' = 'Performance.md'
    'docs/SECURITY-ENGINEERING.md' = 'Security.md'
    'docs/QUALITY.md' = 'Quality.md'
    'docs/SUBMISSION.md' = 'Submission.md'
}
$wikiLinks = [ordered]@{
    'SRS.md' = 'Requirements'
    'ROADMAP.md' = 'Roadmap'
    'ARCHITECTURE.md' = 'Architecture'
    'DESIGN.md' = 'Design'
    'PERFORMANCE.md' = 'Performance'
    'SECURITY-ENGINEERING.md' = 'Security'
    'QUALITY.md' = 'Quality'
    'SUBMISSION.md' = 'Submission'
}
foreach ($source in $mapping.Keys) {
    $content = [IO.File]::ReadAllText((Join-Path $repoRoot $source))
    $content = $content.Replace('../../public/favicon.svg', 'logo.svg').Replace('../screenshots/', 'screenshots/')
    foreach ($link in $wikiLinks.Keys) {
        $content = $content.Replace("]($link)", "]($($wikiLinks[$link]))")
        $content = $content.Replace("](docs/$link)", "]($($wikiLinks[$link]))")
        $content = $content.Replace("](../$link)", "]($($wikiLinks[$link]))")
    }
    [IO.File]::WriteAllText((Join-Path $wikiClone $mapping[$source]), $content, [Text.UTF8Encoding]::new($false))
}
Copy-Item -LiteralPath (Join-Path $repoRoot 'public/favicon.svg') -Destination (Join-Path $wikiClone 'logo.svg')
$screenshots = Join-Path $wikiClone 'screenshots'
New-Item -ItemType Directory -Path $screenshots -Force | Out-Null
Get-ChildItem -LiteralPath (Join-Path $repoRoot 'docs/screenshots') -Filter '*.webp' -File | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $screenshots $_.Name)
}
git -C $wikiClone status --short
if (-not $Push) {
    Write-Output "Preview prepared at $wikiClone. Run with -Push to publish."
    return
}

git -C $wikiClone add -- @($mapping.Values) logo.svg screenshots/
if ($LASTEXITCODE -ne 0) { throw 'Wiki staging failed.' }

git -C $wikiClone diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Output "Wiki is already current: https://github.com/$repoName/wiki"
    return
}
if ($LASTEXITCODE -ne 1) { throw 'Could not inspect wiki changes.' }

git -C $wikiClone commit -m 'docs: publish reviewed Trainrug engineering wiki'
if ($LASTEXITCODE -ne 0) { throw 'Wiki commit failed.' }
if ($initial) {
    git -C $wikiClone push -u origin master
} else {
    git -C $wikiClone push
}
if ($LASTEXITCODE -ne 0) {
    throw "Wiki push failed. GitHub may require an initial Home page at https://github.com/$repoName/wiki. The reviewed wiki is prepared at $wikiClone."
}

Write-Output "Published https://github.com/$repoName/wiki"
