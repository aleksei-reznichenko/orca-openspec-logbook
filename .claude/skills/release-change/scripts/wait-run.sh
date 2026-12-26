#!/bin/sh
# Waits for a workflow's run on a commit, and prints how it ended, the run's id and its link.
#
#   wait-run.sh <workflow file> <full commit id> [--past-hold] [--minutes N]
#
# Exit codes: 0 passed, 1 failed (or cancelled), 2 wrong use, 3 held until a person approves it,
# 4 no run, or not finished, after N minutes (20 by default). --past-hold keeps waiting while it is held.

usage() {
  echo "usage: wait-run.sh <workflow file> <full commit id> [--past-hold] [--minutes N]" >&2
  exit 2
}

[ $# -ge 2 ] || usage
workflow=$1
commit=$2
shift 2
past_hold=
minutes=20
while [ $# -gt 0 ]; do
  case $1 in
    --past-hold) past_hold=1 ;;
    --minutes)
      [ $# -ge 2 ] || usage
      minutes=$2
      shift
      ;;
    *) usage ;;
  esac
  shift
done
case $minutes in '' | *[!0-9]*) usage ;; esac
# GitHub finds no run for a shortened id, which would look like a run that hasn't started.
case $commit in *[!0-9a-f]*) usage ;; esac
[ ${#commit} -eq 40 ] || usage

end=$(($(date +%s) + minutes * 60))
while :; do
  # Status, conclusion, id and link of the newest run; empty while there is none, or when GitHub can't be reached.
  run=$(gh run list --workflow "$workflow" --commit "$commit" --limit 1 --json status,conclusion,databaseId,url \
    --jq '.[] | "\(.status)/\(.conclusion) \(.databaseId) \(.url)"' 2>/dev/null)
  state=${run%% *}
  about=${run#* }
  case $state in
    completed/success)
      echo "passed $about"
      exit 0
      ;;
    completed/action_required)
      if [ -z "$past_hold" ]; then
        echo "held $about"
        exit 3
      fi
      ;;
    completed/*)
      echo "failed $about (${state#*/})"
      exit 1
      ;;
  esac
  if [ "$(date +%s)" -ge "$end" ]; then
    case $state in
      '') echo "none: no run of $workflow on $commit" ;;
      completed/*) echo "held $about" ;;
      *) echo "running $about" ;;
    esac
    exit 4
  fi
  sleep 15
done
