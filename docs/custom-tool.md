# 怎样开发自己的 Tool

以 analyze_plateau 为例，在 AI 私教点击「卧推遇到瓶颈了吗？」。关闭云端时，界面直接运行计算逻辑。开启云端时，模型可以选择工具，检查回复下方的调用记录，确认实际用了哪个工具。

1. 先在 shared/plateau.ts 写一个普通函数。输入是记录、动作名和当天日期。输出是日期、重量、次数、差值和状态。算法选最近30天内最后3个独立训练日，找三天都有的重复次数。如果有多个候选，取最近一天重量最大的那个，重量相同时取次数较多者。它只对比首尾，无法确定长期停滞或原因。
2. 在 server/agent.ts 的 coachTools 描述用途和参数。模型只需要填写 exercise。用户身份和数据由服务端提供。
3. 在 shared/coachTools.ts 的 executeCoachTool 中注册允许的名称，检查参数并调用函数。禁止传入其他账号 ID。新增工具要同步添加校验和执行分支。
4. 在 tests/agent.test.ts 覆盖正常、数据不足、参数异常和多账号隔离，在 tests/router.test.ts 检查用户入口。运行 npm run test:coverage。
5. 可以尝试自己写 get_exercise_frequency，输入动作名，返回近30天独立训练日数量。同一天分成三条记录，只能计一天。

模型可能请求的参数示例

```json
{"name":"analyze_plateau","arguments":{"exercise":"杠铃卧推"}}
```

请求示例省略了传输协议的外层字段。云端推理仍需在部署后单独验证。
