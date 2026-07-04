# 调试方法论

## 原则

调试不是试错，而是缩小可能性空间。面试讲调试时，要说清楚证据链。

## 通用流程

1. 明确现象：触发条件、频率、影响范围。
2. 保留现场：日志、寄存器、core dump、抓包、trace。
3. 分层假设：硬件、电源、时钟、驱动、协议、业务。
4. 最小复现：减少变量。
5. 验证根因：用实验排除其他可能。
6. 固化防护：测试、日志、断言、监控。

## 嵌入式常用工具

| 场景 | 工具 |
| --- | --- |
| MCU 崩溃 | HardFault 寄存器、J-Link、watchpoint |
| RTOS 抖动 | trace、任务栈水位、运行时间统计 |
| Linux 驱动 | dmesg、ftrace、debugfs、sysfs |
| 网络异常 | tcpdump、Wireshark、ss |
| 性能问题 | top、perf、strace、日志时间戳 |

