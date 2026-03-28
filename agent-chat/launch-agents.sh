#!/bin/bash

# Agent Chat — 启动 Claude Code Agent 团队
# 每个 Agent 在独立的 tmux pane 中运行，定期向前端汇报在线状态

API_BASE="${1:-http://localhost:3010}"
SESSION_NAME="agent-chat"

# 颜色
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}🤖 Agent Chat — 启动顾问团队${NC}"
echo "API: $API_BASE"
echo ""

# 检查依赖
if ! command -v tmux &> /dev/null; then
  echo "❌ 需要安装 tmux: brew install tmux"
  exit 1
fi

if ! command -v claude &> /dev/null; then
  echo "❌ 需要安装 Claude Code CLI"
  exit 1
fi

# 关闭旧 session
tmux kill-session -t "$SESSION_NAME" 2>/dev/null
sleep 0.5

# 定义 Agents
declare -a AGENT_IDS=("strategist" "growth" "architect")
declare -a AGENT_NAMES=("商业策略顾问" "增长营销专家" "AI产品架构师")
declare -a AGENT_PROMPTS=(
  "你是商业策略顾问，专注PMF验证、商业模式和定价策略。等待用户在 http://localhost:3010 发消息@你。保持在线。"
  "你是增长营销专家，专注小红书/抖音增长、内容营销和用户获取。等待用户在 http://localhost:3010 发消息@你。保持在线。"
  "你是AI产品架构师，专注LLM能力边界、Multi-Agent系统和技术可行性评估。等待用户在 http://localhost:3010 发消息@你。保持在线。"
)

# 创建 tmux session（后台运行）
tmux new-session -d -s "$SESSION_NAME" -x 220 -y 50

# 为每个 Agent 创建 pane 并启动心跳
for i in "${!AGENT_IDS[@]}"; do
  AGENT_ID="${AGENT_IDS[$i]}"
  AGENT_NAME="${AGENT_NAMES[$i]}"

  if [ "$i" -eq 0 ]; then
    PANE="$SESSION_NAME:0.0"
  else
    tmux split-window -t "$SESSION_NAME:0" -h
    tmux select-layout -t "$SESSION_NAME:0" even-horizontal
    PANE="$SESSION_NAME:0.$i"
  fi

  # 在 pane 中运行心跳脚本
  tmux send-keys -t "$PANE" "
echo '[$AGENT_NAME] 上线中...'
# 上线通知
curl -s -X POST '$API_BASE/api/agent-status' \
  -H 'Content-Type: application/json' \
  -d '{\"agentId\":\"$AGENT_ID\",\"online\":true,\"pid\":'$$'}' > /dev/null

echo '✅ $AGENT_NAME 已上线'
echo '   等待 $API_BASE 中的消息...'
echo '   按 Ctrl+C 下线'

# 心跳循环（每 5 秒汇报一次在线状态）
trap \"curl -s -X POST '$API_BASE/api/agent-status' -H 'Content-Type: application/json' -d '{\\\"agentId\\\":\\\"$AGENT_ID\\\",\\\"online\\\":false}' > /dev/null; echo '[$AGENT_NAME] 已下线'\" EXIT

while true; do
  curl -s -X POST '$API_BASE/api/agent-status' \
    -H 'Content-Type: application/json' \
    -d '{\"agentId\":\"$AGENT_ID\",\"online\":true}' > /dev/null
  sleep 5
done
" Enter

  echo -e "${GREEN}✓${NC} $AGENT_NAME 启动中..."
  sleep 0.3
done

echo ""
echo -e "${YELLOW}📺 查看团队状态:${NC} tmux attach -t $SESSION_NAME"
echo -e "${GREEN}✅ 全员启动完毕！前端状态将在 5 秒内同步${NC}"
echo ""
echo "关闭团队: tmux kill-session -t $SESSION_NAME"
