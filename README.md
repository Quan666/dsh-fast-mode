# 快速模式 · Fast mode

选择支持的模型后，点击输入框旁的闪电按钮即可请求快速推理。关闭开关后，插件不再添加加速参数，不会覆盖代理端已有的加速规则。

**开启不代表上游已加速。** 使用 CLIProxyAPI 等网关时，模型别名、协议转换及账号权限都可能影响请求。请根据上游返回的实际服务等级和账单核对效果。快速推理可能额外计费，Claude 的普通与快速请求还使用独立的提示缓存。

## Using the switch

Select a supported model and click the lightning bolt in the composer. Turning it off stops the plugin from adding speed parameters; it does not override gateway defaults.

**The switch requests faster inference, not a guaranteed speedup.** Check the upstream response and billing records, especially when a gateway translates requests or renames models. Faster inference may cost more. Claude keeps separate prompt caches for standard and fast requests.
