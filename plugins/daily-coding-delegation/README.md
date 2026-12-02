# Daily Coding Delegation

在 `group/daily-coding` 中让 Codex 主模型自行判断何时委派实现。适合委派的工作包括边界明确的编码和测试。主模型保留需求判断、方案、必要的接口决策和最终评审。

## 使用

1. 在 Magpie 建好 Daily Coding 路由组。把负责方案和评审的模型放在默认首位，并用 `subagent` 规则优先选负责实现的模型。
2. 在 Codex 选 `group/daily-coding`，像平时一样描述任务。客户端提供 `spawn_agent` 工具时，插件会给符合条件的主对话追加指令。子代理继承组名之后，由 Magpie 的子代理规则选实际模型。
3. 如果路由组已有 `[设计]`、`[评审]` 或 `[实现]` 的手动规则，仍可用这些标签指定本轮的处理方式。带标签的请求与子代理请求都会跳过指令追加。

插件支持 Codex 使用的 Responses 请求。模型根据任务和客户端权限决定是否实际启动子代理。请让子代理继承当前组名，才能命中这个组的 `subagent` 规则。 [Magpie 请求钩子](https://github.com/yetone/magpie/blob/main/docs/subsystems/gateway-request-hooks.md) · [Codex 子代理](https://learn.chatgpt.com/docs/agent-configuration/subagents)

## 安装

需要支持异步请求钩子的 Magpie。请把仓库克隆到长期保留的位置，Magpie 会记录插件的本地目录。

```sh
git clone https://github.com/Yang-SyZng/magpie-plugins.git
cd magpie-plugins
magpie plugin add "$PWD/plugins/daily-coding-delegation"
```

默认只作用于 `daily-coding`。更换目标组时，在 **Plugins → Installed → Options** 里填写 `group`，或运行以下命令。

```sh
magpie plugin options "$PWD/plugins/daily-coding-delegation" '{"group":"daily-coding"}'
```

需要暂停自动委派时，可在 **Plugins → Installed** 里关闭插件，或运行 `magpie plugin off "$PWD/plugins/daily-coding-delegation"`。

## 测试

```sh
node --test plugins/daily-coding-delegation/test/delegation.test.js
```

已用 Magpie 0.1.5235、Codex 0.172.0 和模拟上游验证。主会话收到委派指令，Codex 启动的子代理继承了组名并走实现模型，主会话随后回到首选模型。另覆盖手动标签、其他组、客户端未提供委派工具和插件停用。
