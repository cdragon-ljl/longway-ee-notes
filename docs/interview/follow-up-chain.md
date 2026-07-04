# 追问链

> 追问链的目标是把一个入口问题扩展成“原理、工程、调试、项目”四层。下面每个问题都附带可直接回答的版本。

## Cortex-M 中断

### Q1：中断向量表在哪里？

**回答：** 向量表通常位于 flash 起始地址或由 VTOR 指向的地址，第 0 项是初始 MSP，第 1 项是 Reset_Handler，后续是异常和外设中断入口。bootloader/app 分区时，app 启动前要把 VTOR 切到 app 向量表。

### Q2：进入中断时哪些寄存器自动入栈？

**回答：** Cortex-M 异常进入时硬件通常压栈 R0-R3、R12、LR、PC、xPSR；RTOS 切换任务时还会由软件保存 R4-R11 等寄存器。

### Q3：中断优先级和抢占优先级怎么理解？

**回答：** 数值越小通常优先级越高。高优先级中断可抢占低优先级中断，是否能抢占受优先级分组、BASEPRI/PRIMASK 和 RTOS 配置影响。

### Q4：FreeRTOS 临界区如何影响中断？

**回答：** Cortex-M 端口常用 BASEPRI 屏蔽一部分可调用内核 API 的中断，保护内核链表和调度状态；高于该阈值的紧急中断仍可运行，但不能调用 FreeRTOS API。

### Q5：如果现场丢失，怎么调试？

**回答：** 增加 HardFault dump，保存 stacked PC/LR/xPSR、CFSR/HFSR/BFAR/MMFAR、任务名、栈水位和最近日志；必要时加 watchpoint、栈哨兵和复现压力测试。

## Linux 驱动

### Q1：字符设备的 `open/read/write/ioctl` 如何注册？

**回答：** 通过 `file_operations` 结构体提供函数指针，使用 `cdev_init/cdev_add` 注册到内核，再通过 class/device 生成 `/dev` 节点。

### Q2：`copy_to_user` 和 `copy_from_user` 为什么必要？

**回答：** 用户指针不可信，可能无效、不可访问或触发 page fault。内核必须通过专用 API 安全访问用户空间并检查返回值，不能直接解引用。

### Q3：设备树节点如何和驱动匹配？

**回答：** platform driver 通过 `of_match_table` 中的 compatible 字符串匹配设备树节点，匹配后调用 probe 获取 reg、irq、clock、gpio 等资源。

### Q4：中断、workqueue、tasklet/threaded irq 怎么选？

**回答：** 顶半部只做快速确认和清中断；需要睡眠或耗时处理用 threaded irq/workqueue；tasklet/softirq 适合不可睡眠的下半部，但新代码更倾向 threaded irq 或 workqueue。

### Q5：如果驱动偶现卡死，怎么定位？

**回答：** 看 dmesg、锁、wait queue、线程栈、ftrace、irq 计数和硬件状态。重点确认是否在原子上下文睡眠、锁顺序错误、中断丢失、设备移除竞态或用户态阻塞语义设计错误。

## 项目能力

### Q1：项目最难的问题是什么？

**回答：** 选择一个有证据链的问题，不要选“工作量大”。按现象、限制条件、候选根因、定位证据、最终修复和防复发讲。

### Q2：你怎么证明这个方案有效？

**回答：** 给出 before/after 数据、测试环境、日志/抓包/trace、回归范围和线上结果。没有数据时至少说明可复现实验和验证步骤。

### Q3：有没有做过性能、功耗或稳定性优化？

**回答：** 按指标讲：启动时间、CPU、内存、功耗、延迟、吞吐、丢包率或故障率。说明瓶颈在哪里、改了什么、收益多少、代价是什么。

### Q4：如果重做一次，会怎么改架构？

**回答：** 从边界、可观测性、测试、配置管理和故障恢复回答。不要否定原方案，而是说明在当时约束下的取舍，以及有更多时间/资源时的演进方向。

