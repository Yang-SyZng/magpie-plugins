# Magpie 插件

这里收录我为 [Magpie](https://usemagpie.ai/) 制作的插件。每个插件的源码、安装方法和配置说明放在各自的目录中。

## 插件索引

| 分类 | 插件 | 功能 |
| --- | --- | --- |
| 路由与额度 | [Sharing Quota](plugins/sharing-quota/) | 在指定路由组中为共享的 ChatGPT Plus 留出 5 小时额度。达到阈值时跳过 ChatGPT，由组内的下一条渠道接手。 |
| 编码协作 | [Daily Coding Delegation](plugins/daily-coding-delegation/) | 给 Daily Coding 的 Codex 主对话追加委派指令，由主模型判断何时把实现交给子代理。 |
