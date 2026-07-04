# ARM64 SoC 启动链

<!-- kb:topic -->

## 面试卡片

**一句话回答：** ARM64 Linux SoC 启动通常从 BootROM 开始，依次加载 SPL/TF-A/U-Boot，再加载 kernel、dtb 和 rootfs。BSP 工程师要能定位每一阶段的日志、镜像、存储介质和失败点。

**典型问题：**

- U-Boot 做了什么？
- dtb 什么时候传给内核？
- 板子串口无输出怎么查？

**追问入口：**

- TF-A/BL31。
- secure world / normal world。
- bootargs 和 rootfs。

**易错点：**

- 把 bootloader 和 kernel 的职责混在一起。
- 不知道失败发生在哪个阶段。

## 面试问题与解答

### Q1：ARM64 SoC 启动链通常有哪些阶段？

**回答：** 常见链路是 BootROM、SPL/TPL、TF-A、U-Boot、Linux kernel、DTB、rootfs、init。

**底层原理：** 每阶段初始化更复杂的硬件和软件环境，并把控制权交给下一阶段。

**实际应用：** 启动失败时先确定停在哪一阶段，再看对应日志、镜像和硬件信号。

### Q2：BootROM 做什么？

**回答：** BootROM 是芯片固化代码，按 boot mode 从指定介质加载最早阶段镜像并做基本校验。

**底层原理：** 它运行在片上 ROM/SRAM，能力有限但决定启动介质和镜像格式要求。

**实际应用：** 启动介质不访问、maskrom 模式或下载工具识别异常时，先查 boot strap 和镜像头。

### Q3：SPL/TPL 为什么存在？

**回答：** 它们用于在资源很少的早期阶段初始化 DRAM、时钟和存储，再加载更大的后续镜像。

**底层原理：** BootROM 可用内存有限，完整 U-Boot 或内核无法直接运行。

**实际应用：** DDR 参数错通常在 SPL 阶段暴露，表现为随机死机或加载后续镜像失败。

### Q4：TF-A/BL31 的职责是什么？

**回答：** TF-A 提供 EL3 安全监控、PSCI、异常级切换和安全世界相关初始化。

**底层原理：** ARMv8 有多个异常级，Linux 通常运行在 EL1，安全监控运行在 EL3。

**实际应用：** CPU hotplug、suspend、reset 等 PSCI 问题要看 TF-A 与内核协作。

### Q5：U-Boot 的主要工作是什么？

**回答：** U-Boot 初始化板级外设，提供命令行，加载 kernel/dtb/initrd，设置 bootargs 并启动内核。

**底层原理：** 它处于 bootloader 后期，连接存储、网络、环境变量和内核启动协议。

**实际应用：** 调试时用 U-Boot 命令读写内存、查看分区、加载 DTB、验证镜像 hash。

### Q6：kernel Image、dtb、initrd 三者关系是什么？

**回答：** Image 是内核，dtb 是硬件描述，initrd/initramfs 是早期用户态根文件系统。

**底层原理：** U-Boot 把它们加载到内存并按启动协议把地址传给内核。

**实际应用：** 地址重叠或 dtb/initrd 地址错误会导致 kernel 解压、解析或 mount 失败。

### Q7：bootargs 有什么作用？

**回答：** bootargs 传递内核命令行，如 console、root、earlycon、loglevel、init、cma 等参数。

**底层原理：** 内核早期解析 command line，影响日志、rootfs、驱动和内存分配。

**实际应用：** rootfs mount 失败、无串口日志、CMA 不足时都要检查 `/proc/cmdline`。

### Q8：DTB 在启动链中何时生效？

**回答：** U-Boot 加载并传递 DTB，内核早期解析它来建立设备模型和内存布局。

**底层原理：** DTB 内容决定 memory、chosen、reserved-memory 和外设资源。

**实际应用：** 改 DTS 后要确认启动使用的是新 DTB，而不是旧分区或内核内置版本。

### Q9：EL3、EL2、EL1 分别是什么？

**回答：** EL3 是安全监控，EL2 是虚拟化层，EL1 通常运行内核，EL0 运行用户态。

**底层原理：** ARMv8 异常级提供权限和隔离层次，启动链逐步降级到 Linux 所需环境。

**实际应用：** 虚拟化、TrustZone、PSCI 和安全启动问题要理解异常级分工。

### Q10：secure world 和 normal world 有什么区别？

**回答：** secure world 运行可信固件或 TEE，normal world 运行普通 U-Boot/Linux。

**底层原理：** TrustZone 通过安全状态隔离资源和异常处理。

**实际应用：** 安全存储、DRM、加密和某些电源服务可能跨 secure monitor 调用。

### Q11：PSCI 在 Linux 中有什么用？

**回答：** PSCI 是电源状态协调接口，Linux 用它做 CPU on/off、system reset、suspend 等。

**底层原理：** 内核通过 SMC/HVC 调用固件服务，而不是直接控制所有电源细节。

**实际应用：** CPU 热插拔或 suspend 失败时要同时看内核 PSCI 日志和 TF-A 配置。

### Q12：启动地址和加载地址为什么重要？

**回答：** 镜像必须加载到与格式和启动协议匹配的安全内存区域，避免覆盖 U-Boot、DTB、initrd 或自身。

**底层原理：** 内存布局由 bootloader、kernel 解压、reserved-memory 和 DRAM 范围共同决定。

**实际应用：** U-Boot 环境变量中的 loadaddr/fdtaddr/ramdiskaddr 要和板子内存布局一致。

### Q13：安全启动链关注什么？

**回答：** 关注镜像签名、hash、回滚版本、密钥存储和每阶段验证下一阶段。

**底层原理：** 可信链要求从不可篡改根开始逐级验证，防止加载未授权代码。

**实际应用：** 产品量产时 bootloader、kernel、rootfs 和 OTA 都要纳入签名和回滚策略。

### Q14：A/B 分区升级如何影响启动链？

**回答：** bootloader 根据元数据选择 A 或 B 分区，启动成功后标记可用，失败则回滚。

**底层原理：** 升级可靠性依赖原子元数据、启动计数和健康确认。

**实际应用：** OTA 设计要处理断电、坏包、首次启动失败和跨版本兼容。

### Q15：early console 在 ARM64 启动中有什么价值？

**回答：** 它在完整串口驱动加载前输出早期日志，帮助定位 kernel 早期卡死。

**底层原理：** earlycon 通过 bootargs 和 MMIO 地址直接初始化简化 console。

**实际应用：** 无 kernel log 时加 earlycon、loglevel 和 initcall_debug 能快速缩小范围。

### Q16：rootfs 切换发生在哪里？

**回答：** 内核挂载真实 rootfs 或 initramfs 后启动第一个用户态进程，如 init/systemd。

**底层原理：** VFS 和块设备/文件系统驱动必须在此之前就绪。

**实际应用：** 根文件系统失败要查 bootargs、驱动内建、分区、文件系统和 init 程序。

### Q17：启动时间如何分段优化？

**回答：** 分 BootROM/SPL、U-Boot、kernel、driver probe、rootfs、用户态服务逐段打点。

**底层原理：** 启动耗时由串行阶段组成，必须先找最大瓶颈再优化。

**实际应用：** U-Boot 延时、kernel initcall、驱动 probe 等待和 systemd 服务并行化是常见优化点。

### Q18：启动链版本如何管理？

**回答：** 记录 BootROM 模式、SPL/U-Boot、TF-A、kernel、DTB、rootfs 和应用版本。

**底层原理：** 跨阶段版本不匹配会导致难以复现的启动问题。

**实际应用：** 启动日志打印版本矩阵，发布包绑定镜像 hash 和 manifest。

### Q19：如何定位 U-Boot 到 kernel 的跳转失败？

**回答：** 检查镜像格式、加载地址、cache 状态、DTB 地址、bootargs、异常级和串口输出。

**底层原理：** 跳转边界要求寄存器、内存和固件服务满足内核启动协议。

**实际应用：** 先用已知可启动镜像对比，再逐项替换 kernel、dtb、bootargs 找差异。

### Q20：面试如何讲 ARM64 启动链？

**回答：** 要按阶段讲职责、证据和故障点，体现系统视角而不是只背名词。

**底层原理：** 启动链是硬件、固件、内核和用户态的主干，任何阶段出错都要能分层。

**实际应用：** 准备一个串口无输出、kernel panic、rootfs mount 或 OTA 回滚案例。

## 工程细节

常见启动链：

```text
BootROM -> SPL/TPL -> TF-A -> U-Boot -> Linux Kernel + DTB -> rootfs -> init
```

排查时先问：供电是否正常、时钟是否起来、串口 pinmux 是否正确、镜像是否烧录到正确偏移、boot media 是否匹配。

## 体系讲义

启动链是平台工程的主干。设备树、驱动、rootfs、内核配置都依赖启动链把正确参数和硬件描述传下去。

## 项目表达

可以讲一次板级 bring-up：从串口日志、U-Boot 命令、内核 panic、rootfs mount 失败逐层定位。体现系统视角。

## 参考资料

- [U-Boot documentation](https://docs.u-boot.org/en/latest/)
- [Linux kernel docs: Devicetree](https://docs.kernel.org/devicetree/index.html)

## 复习任务

- [ ] 画出 SoC 启动链。
- [ ] 能说明 U-Boot 和 kernel 的分工。
- [ ] 准备一个启动失败定位路径。
