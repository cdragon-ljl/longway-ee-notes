# 嵌入式软件面试知识库

> 面向嵌入式软件工程师求职复习：用系统知识做骨架，用高频追问做训练，用项目表达把能力说清楚。

| 入口 | 说明 |
| --- | --- |
| 复习主线 | C/C++ -> MCU/RTOS -> Linux BSP -> 网络并发 -> 项目表达 |
| JD 输入 | `jd/` 中的截图先进入截图收件箱，再提取成岗位能力图谱 |
| 当前目标 | 建立资深工程师复习主干：每个问题都有回答、底层原理、实际应用和官方资料入口 |

## 从这里开始

1. 先读 [怎么复习](docs/guide/how-to-use.md)，确定每天的节奏。
2. 用 [30 天计划](docs/roadmap/30-day-plan.md) 安排第一轮覆盖。
3. 遇到 JD 截图，放进 `jd/`，再按 [JD 截图流程](docs/guide/jd-workflow.md) 提取要求。
4. 每个知识点按 [内容模板](docs/guide/content-template.md) 补齐“能答、能追问、能落项目”三层内容。
5. 遇到术语边界或 API 细节，回到 [官方资料索引](docs/references/official-sources.md) 核对。

## 模块地图

| 模块 | 第一目标 | 面试重点 |
| --- | --- | --- |
| [C/C++](docs/c-cpp/README.md) | 语言基础和工程化能力 | 内存、指针、链接、对象模型、嵌入式 C++ |
| [32 位 MCU](docs/mcu/README.md) | Cortex-M / RISC-V 底层能力 | 中断、启动、外设、低功耗、调试 |
| [ARM64 / RK3588](docs/arm64-rk3588/README.md) | Linux SoC 平台理解 | 启动链、BSP、设备树、多媒体/AI 平台 |
| [RTOS](docs/rtos/README.md) | FreeRTOS / Zephyr 实战 | 调度、同步、任务设计、设备模型 |
| [Linux](docs/linux/README.md) | 内核、驱动、BSP | 驱动模型、设备树、bring-up、调试 |
| [网络编程](docs/network/README.md) | 嵌入式联网问题定位 | Socket、TCP/UDP、协议、抓包 |
| [并发](docs/concurrency/README.md) | 多线程多进程基础 | 同步、IPC、死锁、性能 |
| [项目能力](docs/projects/README.md) | 把经验讲成证据 | 架构、调试、性能、量产问题 |
| [AI开发](docs/ai/README.md) | 用 AI 提升开发调试效率 | 提示词、日志分析、代码审查、原理边界 |
| [JD 匹配](docs/jd/README.md) | 从岗位反推复习优先级 | 技能雷达、缺口、项目话术 |

## 内容写作原则

- 先写一句能在面试中直接回答的话。
- 每个面试问题必须有对应答案，不能只留下题目。
- 再写为什么、怎么实现、常见追问。
- 最后补项目表达：在哪个项目用过、解决了什么问题、怎么量化结果。
- 不为完整而完整；优先补 JD 高频项、官方资料可核对的机制，以及自己项目可支撑的能力点。
