# BSP Bring-up

<!-- kb:topic -->

## 面试卡片

**一句话回答：** BSP bring-up 是让一块板子从上电到系统可用的过程，包含供电、时钟、串口、bootloader、kernel、设备树、rootfs 和关键外设调通。面试回答要按阶段定位，而不是泛泛说“移植系统”。

**典型问题：**

- 新板串口没日志怎么查？
- rootfs mount 失败怎么定位？
- 外设驱动 probe 失败怎么办？

**追问入口：**

- bootargs。
- kernel config。
- initramfs/rootfs。
- board dts。

**易错点：**

- 没有阶段意识。
- 一上来就改驱动，忽略硬件和启动参数。

## 面试问题与解答

### Q1：BSP bring-up 的阶段如何划分？

**回答：** 按硬件上电、BootROM/SPL、U-Boot、kernel、DTB、rootfs、用户态和关键外设分阶段。

**底层原理：** 每个阶段依赖前一阶段提供最小运行环境和参数。

**实际应用：** 定位问题先问卡在哪一阶段，避免没有串口日志就去改 Linux 驱动。

### Q2：新板无串口输出先查什么？

**回答：** 查供电、复位、晶振、boot mode、启动介质、串口硬件、电平转换、pinmux、波特率和镜像偏移。

**底层原理：** 无日志可能发生在 BootROM 之前，也可能是代码跑了但串口路径不通。

**实际应用：** 用示波器看 TX 是否有波形，用 JTAG 或 GPIO 翻转证明程序执行。

### Q3：U-Boot 能启动但 kernel 无日志怎么办？

**回答：** 查 kernel 镜像格式、加载地址、dtb 地址、bootargs、串口 chosen/earlycon 和异常级切换。

**底层原理：** U-Boot 到 kernel 的边界包括镜像、DTB、initrd 和寄存器/内存约定。

**实际应用：** 确认 `booti/bootm` 命令、Image/uImage 格式和 `/chosen/stdout-path`。

### Q4：rootfs mount 失败怎么定位？

**回答：** 查 `root=` 参数、存储驱动、分区表、文件系统支持、initramfs 和 `/sbin/init`。

**底层原理：** 内核能启动不代表用户态可用，rootfs 依赖块设备和 FS 驱动就绪。

**实际应用：** VFS panic 时保留完整 log，确认驱动是否内建而不是模块。

### Q5：earlycon 有什么价值？

**回答：** earlycon 在完整串口驱动 probe 前输出早期内核日志。

**底层原理：** 内核早期 console 使用 bootargs 和固定 MMIO 地址初始化最小输出。

**实际应用：** kernel 早期 panic、DTB 解析问题和 initcall 卡死时，earlycon 是关键证据。

### Q6：DDR 初始化问题有什么表现？

**回答：** 可能表现为 SPL 随机死机、解压内核失败、数据校验错或高温/压力下不稳定。

**底层原理：** DDR 时序和训练由早期固件完成，后续所有阶段依赖它。

**实际应用：** 用内存测试、降频、替换颗粒参数和长稳压测验证 DDR 稳定性。

### Q7：存储启动失败怎么查？

**回答：** 查 boot mode、介质供电、时钟、pinmux、分区偏移、镜像格式和烧录工具。

**底层原理：** BootROM 对启动介质和镜像头有固定要求，SPL/U-Boot 又有自己的加载逻辑。

**实际应用：** eMMC/SD/NAND/NOR 问题要结合启动日志、总线波形和分区表。

### Q8：设备树在 bring-up 中处于什么位置？

**回答：** DTB 是 kernel 理解板级硬件的入口，决定串口、内存、时钟、外设和 rootfs 相关资源。

**底层原理：** U-Boot 传递 DTB，kernel 根据 DTB 创建设备并 probe 驱动。

**实际应用：** 驱动不工作时先确认运行 DTB 版本，再查节点资源。

### Q9：kernel config 对 BSP 有什么影响？

**回答：** 驱动、文件系统、网络、调试和安全选项都由 kernel config 决定，缺项会导致功能不可用。

**底层原理：** DTS 描述硬件，config 决定驱动是否存在，两者缺一不可。

**实际应用：** rootfs 在 eMMC 上时，MMC 和文件系统驱动必须内建或放进 initramfs。

### Q10：外设 probe defer 怎么处理？

**回答：** 查依赖 provider 是否启用并成功 probe，如 clock、regulator、gpio、pinctrl。

**底层原理：** Linux 允许消费者等待供应者，资源未就绪返回 `-EPROBE_DEFER`。

**实际应用：** 大量 defer 时看 `/sys/kernel/debug/devices_deferred` 和 dmesg 中 provider 错误。

### Q11：如何做 bring-up checklist？

**回答：** 列出电源、时钟、复位、串口、启动介质、U-Boot、kernel、DTB、rootfs、网络、存储和关键外设。

**底层原理：** checklist 把跨层经验固化成可复用流程，减少靠个人记忆。

**实际应用：** 每块新板按 checklist 打勾并记录日志、版本、测量结果和问题单。

### Q12：如何管理 BSP 补丁？

**回答：** 把 vendor patch、板级 patch、产品 patch 分层，记录来源、目的、影响和回合策略。

**底层原理：** BSP 长期维护难点在于补丁漂移和升级冲突。

**实际应用：** 使用 git 分支、patch series 或 repo manifest 管理 SDK、U-Boot、kernel 和 rootfs 版本。

### Q13：如何定位内核启动卡在某个 initcall？

**回答：** 打开 initcall_debug、earlycon 和时间戳，观察最后一个 initcall 和耗时。

**底层原理：** Linux 启动按 initcall 等级初始化子系统和驱动，卡住通常是某个驱动等待资源。

**实际应用：** 禁用可疑驱动或延后初始化，结合 ftrace/printk 缩小范围。

### Q14：用户态 init 失败怎么查？

**回答：** 查 init 路径、动态链接器、库依赖、权限、文件系统挂载和 console。

**底层原理：** 内核启动成功后会执行第一个用户态进程，失败会 panic 或掉 shell。

**实际应用：** busybox init、systemd、自定义 app 启动失败时用 initramfs shell 和 strace 定位。

### Q15：网络 bring-up 关注哪些点？

**回答：** 关注 PHY、电源、时钟、reset、MDIO、MAC 地址、pinctrl、驱动和 IP 配置。

**底层原理：** 以太网链路跨 MAC 控制器、PHY 和板级模拟/电源设计。

**实际应用：** 用 ethtool、dmesg、mdio 工具和示波器排查 link 不起或吞吐低。

### Q16：显示/摄像头 bring-up 为什么复杂？

**回答：** 它们涉及 sensor/bridge/panel、MIPI/HDMI/eDP、clock、power、reset、media graph 和 buffer。

**底层原理：** 多媒体链路由多个子设备和异步绑定组成，任一节点错误都会无图像。

**实际应用：** 先验证电源和 ID，再看 media graph、格式协商、帧率和 IOMMU/DMA。

### Q17：如何做 BSP 版本可追溯？

**回答：** 在 U-Boot、kernel、rootfs 和应用中注入 git hash、构建时间、配置和 DTB 版本。

**底层原理：** bring-up 问题常来自镜像不匹配，可追溯性是排错基础。

**实际应用：** 启动日志打印版本矩阵，烧录脚本校验 hash，问题单附完整版本信息。

### Q18：如何处理 vendor SDK 与主线差异？

**回答：** 识别必须保留的硬件支持、可上游替代的补丁和产品私有改动，分层维护。

**底层原理：** vendor SDK 功能全但老旧，mainline 维护好但硬件覆盖可能不足。

**实际应用：** 量产项目以稳定为主，同时为安全更新和长期维护规划升级路径。

### Q19：bring-up 如何和硬件团队协作？

**回答：** 用明确证据沟通：电源时序、波形、寄存器、日志、原理图位置和复现实验。

**底层原理：** BSP 问题常跨硬件和软件，证据比猜测更能推动闭环。

**实际应用：** 串口无输出、PHY 不 link、摄像头无帧都应附测量结果和软件配置。

### Q20：面试如何讲 BSP 能力？

**回答：** 用阶段化排查和跨层证据讲项目，而不是泛泛说移植系统。

**底层原理：** BSP 能力核心是判断问题层级、快速建立最小可用链路并固化流程。

**实际应用：** 准备串口无输出、rootfs mount 失败、外设 probe defer 或启动时间优化案例。

## 工程细节

阶段化排查：

1. 电源/晶振/复位。
2. BootROM/SPL/U-Boot 日志。
3. kernel 解压和 earlycon。
4. dtb 传递和驱动 probe。
5. rootfs mount 和 init。
6. 关键外设验证。

## 体系讲义

BSP 是硬件、bootloader、kernel 和 rootfs 的交界处。优秀的 BSP 工程师能快速判断问题层级，并用日志和测量手段缩小范围。

## 项目表达

讲一个真实 bring-up 问题时，用时间线表达：现象、假设、证据、排除、根因、修复、固化检查项。

## 参考资料

- [U-Boot documentation](https://docs.u-boot.org/en/latest/)
- [Linux kernel docs: Devicetree](https://docs.kernel.org/devicetree/index.html)

## 复习任务

- [ ] 写出新板 bring-up checklist。
- [ ] 准备串口无输出排查路径。
- [ ] 准备 rootfs mount 失败排查路径。
