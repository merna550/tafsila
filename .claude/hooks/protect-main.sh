#!/bin/bash
# Never commit or push to main (CLAUDE.md rule 1). Requires jq.
input=$(cat)
[ "$(jq -r '.tool_name // ""' <<<"$input")" = "Bash" ] || exit 0
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
grep -Eq '\bgit\b[^|;&]*\b(commit|push)\b' <<<"$cmd" || exit 0
deny(){ jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'; exit 0; }
grep -Eq '\bgit\b[^|;&]*\bpush\b[^|;&]*\b(main|HEAD:main|origin[[:space:]]+main)\b' <<<"$cmd" \
  && deny "Blocked: never push to main (CLAUDE.md rule 1). Push the feature branch and open a PR with base main."
[ "$(git -C "${CLAUDE_PROJECT_DIR:-.}" symbolic-ref --short -q HEAD 2>/dev/null)" = "main" ] \
  && deny "Blocked: you are on main and this project never commits to it (CLAUDE.md rule 1). Branch first: git checkout -b feat/<N>-<slug>"
exit 0
