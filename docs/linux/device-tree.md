# 设备树

<!-- kb:topic -->

## 面试卡片

**一句话回答：** 设备树用数据描述板级硬件资源，让内核驱动不必把板级差异写死在代码里。它描述 compatible、reg、interrupts、clocks、gpios、pinctrl 等资源，驱动在 probe 中解析使用。

**典型问题：**

- `compatible` 有什么作用？
- 设备树和驱动如何匹配？
- 修改设备树后为什么驱动没有 probe？

**追问入口：**

- overlay。
- pinctrl 状态。
- clock/reset/regulator。

**易错点：**

- 以为设备树能描述所有业务逻辑。
- compatible 字符串和驱动表不一致。

## 面试问题与解答

### Q1：设备树解决什么问题？

**回答：** 设备树把板级硬件资源从驱动代码中分离，让同一驱动适配不同板子。

**底层原理：** 内核启动时解析 DTB，创建 device 并把资源交给驱动 probe。

**实际应用：** 换 GPIO、clock、regulator 或外设地址时优先改 DTS，而不是改驱动源码。

### Q2：`compatible` 如何设计？

**回答：** 通常从具体到通用排列，如厂商型号加 IP 通用名，用于驱动匹配和兼容回退。

**底层原理：** 驱动 of_match_table 按字符串识别硬件，并可携带 match data。

**实际应用：** 新板驱动不 probe 时先核对 compatible 拼写、大小写和驱动表。

### Q3：`reg` 属性为什么受父节点影响？

**回答：** `reg` 编码由父节点 `#address-cells` 和 `#size-cells` 决定，不是固定两个整数。

**底层原理：** 设备树地址解释依赖总线层级，每层总线有自己的地址和 size 单元。

**实际应用：** 外设地址错时看父 bus 节点和 ranges，反编译 DTB 确认最终地址。

### Q4：`interrupts` 为什么容易写错？

**回答：** 中断属性格式由 interrupt controller binding 决定，通常包含中断号、触发类型等 cell。

**底层原理：** 不同控制器的 `#interrupt-cells` 和编码规则不同。

**实际应用：** GPIO 中断、GIC SPI/PPI、中断极性错误都会导致不进中断或中断风暴。

### Q5：`status = "okay"` 有什么作用？

**回答：** 它启用设备节点，disabled 节点通常不会创建设备或不会 probe。

**底层原理：** 内核 OF 平台总线只为可用节点创建对应设备。

**实际应用：** overlay 中忘记打开 status 是驱动不 probe 的高频原因。

### Q6：pinctrl 节点描述什么？

**回答：** pinctrl 描述引脚复用、电气属性和不同状态，如 default、sleep。

**底层原理：** 外设功能依赖 SoC pin mux 和上下拉/驱动能力配置。

**实际应用：** UART 无输出、I2C 无波形、低功耗漏电都可能是 pinctrl 配错。

### Q7：clock/reset/regulator 在 DTS 中如何影响驱动？

**回答：** 它们描述外设依赖的时钟、复位线和供电，驱动 probe 中获取并启用。

**底层原理：** Linux 子系统用 phandle 把消费者和提供者连接起来。

**实际应用：** 驱动超时前先查 clock 是否开启、reset 是否释放、regulator 电压是否正确。

### Q8：GPIO polarity 为什么重要？

**回答：** GPIO 属性通常包含有效电平，驱动按 active high/low 解释逻辑状态。

**底层原理：** 硬件原理图中的低有效信号需要在设备树中准确表达。

**实际应用：** 复位脚极性写反会导致设备一直被复位或无法复位，probe 读 ID 失败。

### Q9：reserved-memory 用于什么？

**回答：** 用于声明内核不能普通分配的内存区域，如 DMA 池、固件共享内存、framebuffer。

**底层原理：** 内核早期解析 reserved-memory，把区域从 buddy 分配器中保留。

**实际应用：** 多媒体、NPU、remoteproc 和 bootloader 共享内存常需要 reserved-memory。

### Q10：chosen 节点常放什么？

**回答：** chosen 常放 bootargs、stdout-path、initrd 等启动选择信息。

**底层原理：** 它不是硬件设备，而是 bootloader 传递给内核的启动上下文。

**实际应用：** early console 无输出时检查 `/chosen/stdout-path` 和 bootargs 中 earlycon。

### Q11：overlay 的工作机制是什么？

**回答：** overlay 在基础设备树上增删改节点和属性，用于扩展硬件或产品变体。

**底层原理：** 编译或运行时 overlay 会按 phandle/path 合并到 base tree。

**实际应用：** HAT、屏幕、摄像头模组和样机改线可用 overlay 管理差异。

### Q12：binding 文档为什么重要？

**回答：** binding 定义某个 compatible 允许和要求的属性，是 DTS 和驱动之间的契约。

**底层原理：** schema 校验能在构建期发现属性缺失、类型错误和命名不规范。

**实际应用：** 写新驱动时先写 binding，再写示例 DTS，减少后期板级适配混乱。

### Q13：如何确认运行中的 DTB 是新版本？

**回答：** 查看 `/proc/device-tree/model`、`/sys/firmware/fdt` 或反编译运行时设备树，也可加版本属性。

**底层原理：** U-Boot 可能加载旧分区、旧文件或内核内置 DTB，源码改了不代表启动用了。

**实际应用：** bring-up 中每次改 DTS 都记录 DTB hash 和启动日志，避免“改了没生效”。

### Q14：设备树能不能放业务配置？

**回答：** 不建议。设备树描述硬件事实，不应承载频繁变化的业务策略。

**底层原理：** 硬件描述应稳定可复用，业务策略属于应用配置或驱动参数。

**实际应用：** 采样阈值、云端地址、产品策略不要放 DTS；GPIO、时钟、供电才放 DTS。

### Q15：DTS include 层级如何管理？

**回答：** SoC 公共 dtsi 放芯片资源，板级 dts 放原理图差异，产品 overlay 放变体。

**底层原理：** 分层能复用公共定义并避免重复修改。

**实际应用：** RK3588 项目常有 SoC dtsi、核心板 dtsi、底板 dts 和产品 overlay。

### Q16：`aliases` 有什么用？

**回答：** aliases 给节点提供稳定短名，如 serial0、ethernet0，用于驱动或用户空间识别顺序。

**底层原理：** 别名把复杂路径映射成语义名称，避免路径变动影响引用。

**实际应用：** 多个串口时 aliases 决定 ttyS/ttyFIQ 等编号或示例代码引用。

### Q17：phandle 是什么？

**回答：** phandle 是节点引用机制，用于让消费者引用 clock、gpio、regulator、pinctrl 等提供者。

**底层原理：** 设备树用 phandle 连接跨节点资源关系。

**实际应用：** probe defer 常来自 phandle 指向的 provider 未启用或未成功 probe。

### Q18：如何排查驱动 probe 失败的 DTS 问题？

**回答：** 按实际 DTB、status、compatible、binding、资源 phandle、内核配置和 dmesg 错误码顺序查。

**底层原理：** 设备树错误常表现为资源获取失败或依赖未就绪。

**实际应用：** 用 `dtc -I dtb -O dts` 反编译，配合驱动日志确认每个属性解析结果。

### Q19：设备树和 ACPI 有什么关系？

**回答：** 二者都描述硬件资源，嵌入式 ARM/RISC-V 常用设备树，PC/服务器常用 ACPI。

**底层原理：** Linux 设备模型可从不同固件描述创建 device。

**实际应用：** 面试 ARM64 BSP 时重点讲 DTS/DTB/U-Boot 传递，不必把 ACPI 混入主线。

### Q20：面试如何讲设备树能力？

**回答：** 要能从节点示例讲到驱动匹配、资源解析、probe 失败和板级调试。

**底层原理：** 设备树是 BSP、驱动和硬件原理图的交界，不是简单配置文件。

**实际应用：** 准备一个 pinctrl、clock、reset、regulator 或 compatible 配错的真实排查案例。

## 工程细节

排查动作：

```bash
dmesg | grep -i probe
ls /proc/device-tree
dtc -I dtb -O dts board.dtb > board.dts
```

确认节点状态是 `okay`，compatible 匹配，资源 phandle 有效，内核配置启用了对应驱动。

## 体系讲义

设备树把硬件描述从驱动代码中分离。它和 pinctrl、clock、regulator 等子系统紧密相关，是 BSP 适配的核心文件之一。

## 项目表达

可以讲一次因 pinctrl、clock 或 gpio polarity 配错导致外设异常的定位过程。

## 参考资料

- [Linux kernel docs: Devicetree](https://docs.kernel.org/devicetree/index.html)
- [Linux kernel docs: Platform Devices and Drivers](https://docs.kernel.org/driver-api/driver-model/platform.html)

## 复习任务

- [ ] 能解释 compatible/reg/interrupts。
- [ ] 准备一个设备树修改后驱动不加载的排查路径。
- [ ] 读懂一个真实外设节点。
