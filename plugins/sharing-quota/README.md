# Sharing Quota

为共享的 ChatGPT Plus 保留一部分 5 小时额度。默认只作用于 `group/daily-working-sharing`，阈值为 **已用 50%**。

- **低于 50%**时，Magpie 按组内配置正常路由。
- **达到 50%**时，插件在该请求的候选列表里跳过 ChatGPT，后续渠道按组内顺序接手。
- **额度重置**后，Magpie 读到新窗口低于阈值时，ChatGPT 恢复可选。
- **额度不可用**时，例如本地查询失败、读数超过两分钟或有多个 Plus 账号无法区分，受保护组暂时跳过 ChatGPT。

插件按 Magpie 最新读到的**账号总用量**判断。其他用户的用量随 Magpie 的读数更新生效，已经发出的请求继续执行。Magpie 自己发起且绕过插件钩子的内部调用也在这个范围之外。详见 [Magpie 请求钩子](https://github.com/yetone/magpie/blob/main/docs/subsystems/gateway-request-hooks.md)。

## 安装

需要支持异步请求钩子和 `onAccount` 中间件的 Magpie。已用 **0.1.5170** 验证。

先在 Magpie 建好目标路由组，策略设为 **In order**，把 ChatGPT 放在前面，再加入至少一个其他渠道。下面的命令从仓库根目录运行，Magpie 会保留插件目录的路径，因此请把仓库放在方便长期保留的位置。

```sh
git clone https://github.com/Yang-SyZng/magpie-plugins.git
cd magpie-plugins
magpie plugin add "$PWD/plugins/sharing-quota"
```

## 配置

在 Magpie 的 **Plugins → Installed → Options** 中修改，也可以在仓库根目录用 CLI 设置。

```sh
magpie plugin options "$PWD/plugins/sharing-quota" '{"group":"daily-working-sharing","threshold":50}'
```

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `group` | `daily-working-sharing` | 目标路由组的 ID，可带 `group/` 前缀 |
| `threshold` | `50` | 已用百分比，取值 1 到 100 |
| `account` | 自动识别 | 有多个 Plus 账号时，指定要读取的账号别名或登录名。触发阈值后，目标组会跳过其 ChatGPT 候选 |
| `gatewayPort` | 自动识别 | 本地 Magpie 网关端口，常规安装可省略 |

插件通过回环地址读取 Magpie 的 `/v1/magpie/quotas`。启用和停用只影响请求期间的候选筛选。组成员、组规则及账号上限无需修改。若 Magpie 的插件运行时整体不可用，网关按其默认策略继续路由。 [Magpie 中间件说明](https://github.com/yetone/magpie/blob/main/docs/subsystems/gateway-middleware.md)

## 停用

在 Magpie 的 **Plugins → Installed** 里关闭，或从仓库根目录运行：

```sh
magpie plugin off "$PWD/plugins/sharing-quota"
```

## 测试

从仓库根目录运行。测试使用本地模拟额度接口。

```sh
node --test plugins/sharing-quota/test/quota.test.js
```

已在隔离的 Magpie 网关里用模拟上游验证普通 Chat Completions 和流式 Responses。覆盖 49% 使用主力、50% 切换、重置后恢复、普通组隔离、额度接口故障及插件停用。
