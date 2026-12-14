#!/bin/bash
# Refuse to write a file that looks like it carries a real credential (CLAUDE.md rule 6).
# Backstop only — the `security` agent does the real audit. Requires jq.
input=$(cat)
tool=$(jq -r '.tool_name // ""' <<<"$input")
case "$tool" in
  Write)          text=$(jq -r '.tool_input.content // ""' <<<"$input") ;;
  Edit|MultiEdit) text=$(jq -r '[.tool_input.new_string? // empty, (.tool_input.edits // [])[].new_string? // empty] | join("\n")' <<<"$input") ;;
  *) exit 0 ;;
esac
[ -z "$text" ] && exit 0
pat='AKIA[0-9A-Z]{16}'
pat+='|-----BEGIN ([A-Z]+ )?PRIVATE KEY-----'
pat+='|gh[pousr]_[A-Za-z0-9]{36,}'
pat+='|sk-[A-Za-z0-9_-]{32,}'
pat+='|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]+'
pat+='|(api[_-]?key|apikey|secret|token|password|passwd|service[_-]?role)[[:space:]]*[:=][[:space:]]*["'\''][^"'\''<${}[:space:]]{12,}["'\'']'
if grep -Eqi "$pat" <<<"$text"; then
  jq -n '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:"Blocked: this looks like a real credential. Read it through packages/config/env.ts and document the name in .env.example (CLAUDE.md rule 6). If it is a placeholder, make it obviously fake: <your-key-here>."}}'
fi
exit 0
