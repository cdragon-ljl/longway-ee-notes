# RISC-V MCU 中断

<!-- kb:topic -->

## 面试卡片

**一句话回答：** RISC-V MCU 中断围绕特权级、CSR、trap vector 和外部中断控制器展开。回答时要说明 `mtvec`、`mstatus`、`mie/mip`、`mcause` 等寄存器，以及平台级中断控制器的角色。

**典型问题：**

- RISC-V trap 和普通函数调用有什么区别？
- `mtvec` 是什么？
- 如何判断异常原因？

**追问入口：**

- vectored/direct 模式。
- PLIC/CLIC 差异。
- 中断现场保存策略。

**易错点：**

- 把 Cortex-M 的 NVIC 模型直接套到 RISC-V。
- 忽略不同厂商 MCU 中断控制器实现差异。

## 面试问题与解答

### Q1：RISC-V trap 是什么？

**回答：** trap 是异常和中断进入特权处理流程的统称，处理器保存原因并跳到 trap vector。

**底层原理：** 硬件更新 `mepc/mcause/mstatus` 等 CSR，通用寄存器通常由软件入口保存。

**实际应用：** 写 trap handler 时先用汇编保存现场，再分发到 C 函数处理中断或异常。

### Q2：`mtvec` 有什么作用？

**回答：** `mtvec` 保存 machine mode trap 入口地址和模式，决定 trap 进入统一入口还是向量入口。

**底层原理：** 低位编码 mode，高位保存对齐后的 base，direct 和 vectored 模式分发方式不同。

**实际应用：** 启动代码必须初始化 `mtvec`，否则异常会跳到未定义地址导致死机。

### Q3：`mcause` 如何判断中断还是异常？

**回答：** `mcause` 最高位通常表示 interrupt，低位表示具体 cause 编号。

**底层原理：** RISC-V 特权架构把同步异常和异步中断统一记录在 cause CSR。

**实际应用：** fault dump 中先看最高位，再根据编号判断是非法指令、访问错误、定时器中断还是外部中断。

### Q4：`mepc` 和 `mtval` 分别记录什么？

**回答：** `mepc` 记录异常返回地址，`mtval` 提供附加信息，如 fault 地址或非法指令值。

**底层原理：** trap 返回时 `mret` 会回到 `mepc`，软件可按异常类型决定是否修正返回地址。

**实际应用：** 非法访问时结合 `mepc` 反汇编和 `mtval` 地址判断是空指针、越界还是权限问题。

### Q5：`mstatus` 中 MIE/MPIE 有什么意义？

**回答：** MIE 表示 machine mode 当前中断使能，MPIE 保存 trap 前的中断使能状态用于返回恢复。

**底层原理：** 进入 trap 时硬件会更新中断使能栈，防止同级中断无控制嵌套。

**实际应用：** 调试中断不响应时检查 `mstatus.MIE`、`mie` 和平台控制器使能是否同时满足。

### Q6：`mie/mip` 分别做什么？

**回答：** `mie` 控制各类 machine interrupt 使能，`mip` 反映 pending 状态。

**底层原理：** 全局使能、局部使能和 pending 位共同决定中断能否进入。

**实际应用：** 外部中断不来时同时查 `mie.MEIE`、`mip.MEIP`、PLIC/CLIC pending 和外设标志。

### Q7：direct 和 vectored trap 模式怎么选？

**回答：** direct 简单统一，所有 trap 进同一入口；vectored 可减少中断分发开销，但表布局和 cause 编码要求更严格。

**底层原理：** vectored 模式按 cause 偏移到 base 加固定步长入口，同步异常通常仍进 base。

**实际应用：** 早期 bring-up 先用 direct 保证稳定，实时性要求高的定时器或外设中断再考虑 vectored。

### Q8：PLIC 的 claim/complete 流程是什么？

**回答：** CPU 读取 claim 寄存器取得最高优先级 pending 中断号，处理完成后把该号写回 complete。

**底层原理：** PLIC 在核心外部仲裁多个中断源，通过优先级、threshold、enable 和 pending 管理外部中断。

**实际应用：** 忘记 complete 会导致同一中断不再正确触发；优先级/threshold 配错会表现为外设有标志但 CPU 不进中断。

### Q9：CLIC 和 PLIC 有什么差异？

**回答：** CLIC 面向低延迟嵌入式中断，支持更细粒度向量、优先级和抢占；PLIC 更常见于较大系统的外部中断仲裁。

**底层原理：** RISC-V 标准核心 CSR 与平台中断控制器解耦，不同厂商实现差异明显。

**实际应用：** 面试中要区分标准特权寄存器和厂商中断控制器，不能把 Cortex-M NVIC 直接套过来。

### Q10：RISC-V 中断现场为什么常由软件保存？

**回答：** RISC-V 不像 Cortex-M 自动保存一组通用寄存器，trap 入口要按需要保存上下文。

**底层原理：** 精简 ISA 把上下文保存策略交给软件，便于不同 OS/RTOS 按成本裁剪。

**实际应用：** 裸机 handler 可只保存用到的寄存器，RTOS 切换任务则必须保存完整任务上下文。

### Q11：`mret` 返回前要注意什么？

**回答：** 要恢复通用寄存器、设置正确 `mepc/mstatus`，确保中断标志已处理，避免返回后立即再次 trap。

**底层原理：** mret 根据状态寄存器恢复特权级和中断使能，并跳回 mepc。

**实际应用：** 若外设 pending 未清或 PLIC 未 complete，mret 后可能立刻重入中断。

### Q12：定时器中断如何产生？

**回答：** 常见实现是 CLINT/mtime/mtimecmp 或厂商定时器，mtime 达到比较值后置 pending。

**底层原理：** RISC-V 规范定义 timer interrupt 语义，但具体计时器寄存器可能由平台提供。

**实际应用：** RTOS tick 移植时要正确设置下一次 compare，并处理 64 位寄存器读写一致性。

### Q13：RISC-V 异常入口如何和 C 函数衔接？

**回答：** 汇编入口保存寄存器和栈，再把 CSR 现场传给 C handler；C handler 处理后返回汇编恢复现场。

**底层原理：** C ABI 假设调用方已维护栈和寄存器约定，trap 入口必须先构造这种环境。

**实际应用：** 启动文件中 trap_entry 是移植重点，栈未初始化或保存寄存器不全会导致随机崩溃。

### Q14：如何定位非法指令异常？

**回答：** 读取 `mcause` 确认 illegal instruction，查看 `mepc` 和 `mtval`，反汇编对应地址。

**底层原理：** 非法指令可能来自跳转到坏地址、压缩指令支持不匹配、内存被覆盖或 toolchain 架构选项错误。

**实际应用：** 检查编译参数 `-march/-mabi` 是否匹配芯片，确认函数指针、栈和 flash 内容未损坏。

### Q15：访问异常如何定位？

**回答：** 根据 `mcause` 区分取指、load、store 访问错误，再用 `mtval` 看目标地址。

**底层原理：** 总线、PMP、对齐、外设地址和内存映射错误都可能触发访问异常。

**实际应用：** 外设寄存器访问异常时先核对地址、时钟、总线权限和位宽，不要只怀疑 C 代码。

### Q16：PMP 对中断和异常有什么影响？

**回答：** PMP 可限制 machine 之外特权级的内存访问，权限错误会产生访问异常。

**底层原理：** PMP 条目定义地址范围和 R/W/X 权限，影响隔离和安全。

**实际应用：** RTOS 做用户任务隔离时，任务访问非法外设地址会 trap，可用于错误隔离和诊断。

### Q17：如何设计 RISC-V fault dump？

**回答：** 至少 dump `mcause/mepc/mtval/mstatus/mie/mip`、通用寄存器、栈指针、任务名和最近日志。

**底层原理：** RISC-V 自动保存信息少，软件 dump 的完整性直接决定可诊断性。

**实际应用：** 量产设备应把 fault 信息保存到掉电不丢失区域，重启后上传或串口打印。

### Q18：RISC-V 与 Cortex-M 中断移植差异是什么？

**回答：** Cortex-M 有统一 NVIC 和硬件栈帧，RISC-V 标准化 CSR 但中断控制器和现场保存更依赖平台/软件。

**底层原理：** 两者异常模型边界不同，RTOS port 层实现差异较大。

**实际应用：** 从 Cortex-M 迁移到 RISC-V 时重点看 trap_entry、PLIC/CLIC、timer tick 和临界区实现。

### Q19：中断优先级反转在 RISC-V MCU 中如何避免？

**回答：** 要清楚平台控制器优先级、threshold 和 RTOS 临界区屏蔽策略，避免低重要任务持有资源阻塞高重要事件。

**底层原理：** 外部中断控制器只处理硬件优先级，软件资源锁还会引入任务层优先级关系。

**实际应用：** 共享总线驱动使用 mutex 和优先级继承，ISR 只唤醒任务，不在 ISR 中等待资源。

### Q20：面试如何讲 RISC-V 中断即使项目经验不多？

**回答：** 诚实说明经验边界，然后从 `mtvec/mcause/mepc/mstatus/mie/mip` 和 PLIC/CLIC 讲出调试路径。

**底层原理：** 资深能力体现为能从规范和厂商手册建立模型，而不是背某一家 SDK。

**实际应用：** 准备一张 Cortex-M 到 RISC-V 概念映射表，并讲一个异常寄存器定位思路。

## 工程细节

常见排查寄存器：

- `mcause`：trap 原因。
- `mepc`：异常返回地址。
- `mtval`：异常附加信息。
- `mstatus`：全局中断状态。
- `mie/mip`：中断使能和挂起。

## 体系讲义

RISC-V 定义 ISA 和特权架构，但具体 MCU 的中断控制器、时钟、外设仍由厂商实现。面试中要把“标准寄存器”和“平台实现”分开讲。

## 项目表达

如果做过 RISC-V MCU，可讲启动文件、trap handler、外设中断接入和调试路径。没做过也要能说明和 Cortex-M 的概念映射与差异。

## 参考资料

- [RISC-V unified DB: Machine-Level ISA](https://riscv-software-src.github.io/riscv-unified-db/manual/html/isa/isa_20240411/chapters/machine.html)
- [RISC-V Specifications](https://riscv.org/technical/specifications/)

## 复习任务

- [ ] 记住 `mtvec/mcause/mepc/mtval` 的用途。
- [ ] 对比 NVIC 和 PLIC/CLIC。
- [ ] 准备一个从异常寄存器定位问题的回答。
