# Linux 驱动模型

<!-- kb:topic -->

## 面试卡片

**一句话回答：** Linux 驱动模型围绕 bus、device、driver、class 组织设备和驱动匹配。嵌入式平台常见 platform driver 通过设备树匹配，probe 中获取资源并注册字符设备、输入设备、网络设备等上层接口。

**典型问题：**

- platform driver 的 probe 什么时候调用？
- 字符设备驱动注册流程是什么？
- `copy_to_user` 为什么必要？

**追问入口：**

- `devm_` 资源管理。
- sysfs/class/device。
- 中断下半部。

**易错点：**

- 只会写 file_operations，不知道设备模型。
- 在原子上下文睡眠。

## 面试问题与解答

### Q1：Linux 设备模型的核心对象是什么？

**回答：** 核心对象包括 bus、device、driver、class，驱动通过总线匹配设备并向上暴露子系统接口。

**底层原理：** 内核用统一模型管理设备生命周期、sysfs、热插拔、PM 和驱动绑定。

**实际应用：** platform、i2c、spi、usb、pci 驱动都遵循 device/driver 匹配和 probe/remove 思路。

### Q2：platform driver 什么时候 probe？

**回答：** 当 platform device 与 platform driver 匹配成功且依赖资源可用时，内核调用 probe。

**底层原理：** 嵌入式 platform device 多来自设备树，匹配依据 `compatible` 和驱动 `of_match_table`。

**实际应用：** 驱动不 probe 时查 DTS status、compatible、内核配置、模块加载和 deferred probe。

### Q3：probe 中通常做什么？

**回答：** 获取 reg/irq/clock/reset/gpio/pinctrl/regulator 等资源，初始化硬件并注册到对应内核子系统。

**底层原理：** probe 是设备生命周期入口，资源获取和上层接口注册应在这里闭环。

**实际应用：** 字符设备、input、net、iio、media 驱动都在 probe 中建立用户态或内核子系统可见接口。

### Q4：remove 中要做什么？

**回答：** 撤销注册、停止硬件、中断解绑、释放资源，并确保并发用户不再访问已释放对象。

**底层原理：** 设备生命周期可能因模块卸载、热插拔或驱动解绑结束，必须处理引用和同步。

**实际应用：** 字符设备 remove 前要阻止新 open，等待正在进行的 I/O 或让其返回错误。

### Q5：`devm_` 资源管理有什么价值？

**回答：** `devm_` 资源会绑定到 device 生命周期，probe 失败或 remove 时自动释放。

**底层原理：** device managed resource 用栈式清理模型减少错误路径泄漏。

**实际应用：** 时钟、GPIO、ioremap、IRQ 等资源优先用 devm API，复杂顺序仍要人工控制。

### Q6：字符设备注册流程是什么？

**回答：** 分配设备号，初始化 cdev，添加 cdev，创建 class/device，提供 file_operations。

**底层原理：** cdev 连接 VFS 文件操作和驱动对象，class/device 让 udev 创建设备节点。

**实际应用：** 用户态通过 `/dev/xxx` open/read/write/ioctl 访问，驱动用 private_data 关联设备实例。

### Q7：`copy_to_user/from_user` 为什么必要？

**回答：** 用户指针不可信，内核不能直接解引用，必须通过安全拷贝 API 并检查返回值。

**底层原理：** 用户页可能不存在、权限不足或跨页，访问可能触发 fault。

**实际应用：** ioctl 结构体要校验 size/version，read/write 要处理短拷贝和错误码。

### Q8：内核中 mutex 和 spinlock 怎么选？

**回答：** 可睡眠上下文和长临界区用 mutex，原子上下文或极短临界区用 spinlock。

**底层原理：** spinlock 持有期间不能睡眠，mutex 可能睡眠并触发调度。

**实际应用：** 中断 handler 共享状态用 spinlock 或原子操作，用户 read/write 路径保护配置可用 mutex。

### Q9：中断上半部和下半部如何选择？

**回答：** 上半部快速清中断和记录状态，耗时或可睡眠处理放 threaded irq/workqueue。

**底层原理：** 硬中断上下文不能睡眠，长时间执行会影响系统实时性。

**实际应用：** GPIO 中断后读取 I2C 传感器应放 threaded irq 或 workqueue，因为 I2C 可能睡眠。

### Q10：wait queue 用于什么？

**回答：** wait queue 用于进程等待某个条件，条件满足时由驱动唤醒。

**底层原理：** 它把进程置为睡眠状态并让调度器运行其他任务，避免忙等。

**实际应用：** 阻塞 read 等待数据到达，ISR 或工作线程写入数据后 `wake_up_interruptible`。

### Q11：poll/select/epoll 驱动侧如何支持？

**回答：** 驱动实现 `.poll`，把等待队列注册给 VFS，并返回当前可读/可写事件 mask。

**底层原理：** 用户态 I/O 复用依赖驱动报告 fd 状态和唤醒等待者。

**实际应用：** 字符设备有数据时唤醒 wait queue，应用 epoll 才能及时收到事件。

### Q12：mmap 在驱动里适合什么？

**回答：** 适合大块 buffer、帧缓存、DMA buffer 或共享内存，避免频繁 read/write 拷贝。

**底层原理：** mmap 把内核或设备内存映射到用户虚拟地址空间，需要处理缓存属性和生命周期。

**实际应用：** 摄像头、显示、AI 推理 buffer 常用 mmap 或 dma-buf 共享。

### Q13：DMA mapping API 解决什么问题？

**回答：** 它处理 CPU 地址到设备可访问地址的映射、cache 同步和 IOMMU 关系。

**底层原理：** 设备看到的 DMA 地址不一定等于 CPU 物理地址，cache 一致性也由架构决定。

**实际应用：** 驱动不要手工 virt_to_phys；流式 DMA 用 map/unmap，一致性 buffer 用 coherent API。

### Q14：deferred probe 是什么？

**回答：** probe 因依赖资源尚未就绪返回 `-EPROBE_DEFER`，内核稍后重试。

**底层原理：** 设备初始化有依赖图，clock/regulator/gpio 控制器可能晚于消费者注册。

**实际应用：** 看到驱动反复 defer 要查供应者驱动是否启用、DTS phandle 是否正确。

### Q15：sysfs、procfs、debugfs 怎么选？

**回答：** sysfs 暴露设备属性和稳定 ABI，procfs 偏进程/内核信息，debugfs 只用于调试不保证 ABI。

**底层原理：** 不同虚拟文件系统定位不同，滥用会造成维护和兼容问题。

**实际应用：** 产品控制接口不要放 debugfs；临时寄存器 dump 和调试开关可以放 debugfs。

### Q16：设备 PM 在驱动中关注什么？

**回答：** 关注 suspend/resume、runtime PM、clock/power domain、唤醒源和状态保存恢复。

**底层原理：** Linux 电源管理会在系统睡眠或运行时空闲时关闭资源，驱动必须配合。

**实际应用：** 触摸、网络、串口唤醒要配置 wakeup irq，并确保 resume 后硬件状态恢复。

### Q17：驱动中的引用计数为什么重要？

**回答：** 设备对象可能被 open 文件、异步 work、IRQ 和 remove 路径同时引用，引用计数防止提前释放。

**底层原理：** 内核对象生命周期和并发路径复杂，释放时机必须可证明。

**实际应用：** remove 时取消 work、同步 IRQ、等待 open 引用释放，避免 use-after-free。

### Q18：内核日志如何用于定位 probe 失败？

**回答：** 打印资源名、错误码、阶段和关键寄存器，结合 dynamic debug 控制粒度。

**底层原理：** 内核错误码携带语义，如 `-ENOENT` 资源缺失、`-EINVAL` 参数错、`-EPROBE_DEFER` 依赖未就绪。

**实际应用：** probe 每一步检查返回值并带设备名输出，比最后一个通用失败更易定位 DTS 或硬件问题。

### Q19：如何处理用户态并发访问驱动？

**回答：** 定义是否支持多 open、多线程读写和 ioctl 并发，用锁、状态机和引用计数保护。

**底层原理：** VFS 可让多个进程同时进入驱动 file_operations，驱动必须自保。

**实际应用：** 独占设备在 open 时加 atomic 标志，支持并发的设备要隔离 per-file 和 per-device 状态。

### Q20：面试如何讲 Linux 驱动能力？

**回答：** 从设备模型、资源获取、子系统接口、并发、PM、调试和用户态 ABI 讲完整链路。

**底层原理：** 资深驱动不是只会写 file_operations，而是能处理生命周期和跨子系统问题。

**实际应用：** 准备一个 probe defer、IRQ 卡死、用户态阻塞或 DMA cache 问题案例。

### Q21：V4L2 框架解决什么问题？

**回答：** V4L2 为视频采集、输出、编解码、调谐器等设备提供统一用户态 API 和内核驱动框架。

**底层原理：** 内核用 video_device、v4l2_device、v4l2_subdev、vb2 queue 和 media controller 描述视频设备和数据流。

**实际应用：** 摄像头应用通过 `/dev/videoX` 查询格式、申请 buffer、排队、启动 stream，再取帧处理。

### Q22：V4L2 buffer 流程是什么？

**回答：** 典型流程是 querycap、enum/set format、reqbufs、querybuf、mmap、qbuf、streamon、dqbuf、streamoff。

**底层原理：** videobuf2 管理用户态和驱动之间的 buffer 生命周期，驱动填充帧后返回给用户态。

**实际应用：** 摄像头无帧时要查 buffer 是否 qbuf、stream 是否开启、中断是否到来、DMA 是否写入。

### Q23：V4L2 subdev 和 media controller 有什么价值？

**回答：** subdev 把 sensor、CSI、ISP、decoder 等子设备拆开，media controller 描述实体、pad 和 link。

**底层原理：** 复杂视频链路不是单个 video node，而是多个子设备组成的 pipeline。

**实际应用：** 调试摄像头时用 media-ctl 查看拓扑，用 v4l2-ctl 设置格式并确认每个 pad 的 mbus code。

### Q24：V4L2 M2M 设备是什么？

**回答：** Memory-to-memory 设备从内存取输入帧，处理后输出到另一块内存，常见于视频编解码、缩放和格式转换。

**底层原理：** M2M 驱动有输出队列和捕获队列，两个队列共同描述一次处理事务。

**实际应用：** VPU 编解码、RGA 格式转换常用 M2M 模型，应用需要同时管理输入和输出 buffer。

### Q25：ALSA 和 ASoC 的关系是什么？

**回答：** ALSA 提供 Linux 音频用户态/内核接口，ASoC 是面向嵌入式 SoC 音频的子框架。

**底层原理：** ASoC 把音频系统拆成 CPU DAI、Codec DAI、Platform DMA 和 Machine driver。

**实际应用：** 移植音频板卡时通常要写/改 codec 驱动、machine driver、DTS 的 sound card 和 dai-link。

### Q26：ALSA PCM 播放/录音基本流程是什么？

**回答：** 用户态打开 PCM 设备，配置 hw/sw params，写入或读取环形 buffer，启动后由 DMA 和中断推进。

**底层原理：** PCM 子系统以 period、buffer、sample rate、format、channel 描述音频流。

**实际应用：** 无声或杂音时查采样率、位宽、通道、MCLK/BCLK/LRCLK、DMA period 和 codec mixer。

### Q27：ASoC DAI link 配置关注什么？

**回答：** 关注 CPU DAI、Codec DAI、时钟主从、格式 I2S/Left Justified/TDM、采样率和 slot 配置。

**底层原理：** 数字音频接口要求两端在时钟、帧同步、数据对齐和位宽上完全一致。

**实际应用：** I2S 无声常见原因是 MCLK 未开、主从配反、BCLK/LRCLK 不匹配或 codec 未取消 mute。

### Q28：字符设备适合什么驱动？

**回答：** 字符设备适合按字节流、命令或简单控制接口访问的设备，如 GPIO 控制、简单传感器、私有加速器控制节点。

**底层原理：** 字符设备通过 VFS file_operations 暴露 open/read/write/ioctl/poll/mmap。

**实际应用：** 如果内核已有 IIO、input、hwmon、net、media 等子系统，优先接入标准子系统，而不是自造字符设备 ABI。

### Q29：块设备如何添加到 Linux？

**回答：** 块设备驱动要注册 gendisk/request queue 或 blk-mq 队列，处理按扇区的读写请求。

**底层原理：** 块层以 bio/request 表达文件系统和页缓存发来的块 I/O，并负责调度和合并。

**实际应用：** eMMC/SD/NVMe 通常用现有子系统；自定义 RAM disk 或 flash translation layer 才会直接写块设备驱动。

### Q30：网络设备驱动如何接入？

**回答：** 网络驱动分配 net_device，设置 netdev_ops，注册设备，并在收发路径处理 skb、NAPI、中断和 DMA。

**底层原理：** Linux 网络栈以 sk_buff 表示数据包，驱动负责和硬件 ring descriptor 交换。

**实际应用：** 以太网驱动调试关注 link、PHY、MAC、DMA ring、NAPI poll、丢包统计和 ethtool。

### Q31：NAPI 解决什么问题？

**回答：** NAPI 在高负载时用轮询替代每包中断，降低中断风暴和上下文切换。

**底层原理：** 网卡中断触发后关闭部分中断，由内核 poll 批量取包，负载下降再恢复中断。

**实际应用：** 网络吞吐低或 CPU 高时，看 NAPI budget、rx ring、软中断和丢包计数。

### Q32：I2C 传感器驱动移植步骤是什么？

**回答：** 添加 DTS 节点和 compatible，确认供电/复位/中断，写 i2c_driver probe，读芯片 ID，注册到 IIO/input/hwmon 等子系统。

**底层原理：** I2C core 根据设备树创建 client，驱动通过 regmap 或 i2c_smbus API 访问寄存器。

**实际应用：** 温湿度、IMU、光照传感器不要只暴露私有 `/dev`，优先看是否适合 IIO 或 hwmon。

### Q33：SPI 传感器驱动移植关注什么？

**回答：** 关注 mode、max-frequency、片选、bits per word、dummy cycle、IRQ、DMA 和电源时序。

**底层原理：** SPI 无地址和应答，协议完全由设备手册定义，控制器只负责时钟和移位。

**实际应用：** SPI ADC、Flash、IMU 调试时先用逻辑分析仪确认 CPOL/CPHA、CS 时序和返回字节。

### Q34：UART 外设如何接入 Linux 驱动？

**回答：** 简单设备可用 serdev 框架绑定到 UART 控制器，复杂协议也可先用 tty 用户态守护进程实现。

**底层原理：** serdev 把 UART 连接的板载外设从普通 tty 抽象成内核 device/driver。

**实际应用：** 蓝牙、GNSS、低速 MCU 协处理器可用 serdev；协议快速迭代阶段可用用户态读写 `/dev/ttySx`。

### Q35：ADC 类传感器在 Linux 中通常接入哪个框架？

**回答：** 通用 ADC 和工业传感器通常接入 IIO，暴露 channel、scale、offset、trigger 和 buffer。

**底层原理：** IIO 面向 ADC/DAC/IMU/light 等工业 I/O，支持触发采样和环形 buffer。

**实际应用：** 电压、电流、温度、多通道 ADC 采集应优先写 IIO 驱动，用户态通过 sysfs 或 iio buffer 读取。

### Q36：regmap 在传感器驱动中有什么价值？

**回答：** regmap 统一 I2C/SPI/MMIO 寄存器访问，提供缓存、锁、调试和位操作 helper。

**底层原理：** 很多传感器驱动的核心是寄存器读写，regmap 把总线差异和寄存器访问模式分离。

**实际应用：** 同一芯片有 I2C/SPI 两种接口时，可共享核心逻辑，只替换 regmap bus 初始化。

### Q37：DTS 中传感器节点常见属性有哪些？

**回答：** 常见属性包括 compatible、reg、interrupts、reset-gpios、power-gpios、vdd-supply、clocks、pinctrl 和 bus 参数。

**底层原理：** 驱动 probe 通过这些属性获取板级资源，避免把原理图差异写死。

**实际应用：** 移植新板时先按原理图补齐供电、复位和中断，再用 i2cdetect/spidev 或驱动日志验证。

### Q38：如何决定传感器接 input、IIO、hwmon 还是字符设备？

**回答：** 人机输入事件接 input，采样型传感器接 IIO，温度/电压/风扇等硬件监控接 hwmon，私有控制才考虑字符设备。

**底层原理：** Linux 子系统不仅提供 API，还提供用户态生态、权限、事件和标准工具。

**实际应用：** 加速度计可接 IIO，按键接 input，板载温度接 hwmon，私有 FPGA 控制面可用字符设备。

### Q39：传感器中断和轮询如何选择？

**回答：** 低功耗或事件型数据优先中断，高速连续数据用触发 buffer/DMA，低速状态可轮询。

**底层原理：** 中断减少无效轮询但要求硬件引脚和消抖，连续采样需要 buffer 和时间戳。

**实际应用：** IMU data-ready 中断触发 IIO buffer，温度传感器可 1s 轮询一次。

### Q40：音视频驱动调试常用哪些用户态工具？

**回答：** V4L2 常用 v4l2-ctl、media-ctl、gst-launch；ALSA 常用 aplay、arecord、amixer、alsactl。

**底层原理：** 这些工具能绕过业务应用，直接验证内核接口、格式和数据流。

**实际应用：** 移植摄像头先用 v4l2-ctl 抓 raw/yuyv 帧，音频先用 arecord/aplay 验证 PCM，再接业务。

### Q41：sensor 移植为什么要先读 chip ID？

**回答：** chip ID 是验证供电、复位、总线、电平和基本寄存器访问的最小闭环。

**底层原理：** 在配置复杂功能前，先证明控制通道可用，能减少排查空间。

**实际应用：** 读不到 ID 时先查 DTS 地址、I2C pull-up、SPI mode、reset GPIO、regulator 和时钟。

### Q42：如何处理传感器校准数据？

**回答：** 校准数据可来自出厂 NVM、设备树、文件系统或用户态配置，驱动要明确来源和单位。

**底层原理：** 原始 ADC/传感器值通常需要 scale、offset、温漂和安装误差补偿。

**实际应用：** IIO channel 暴露 raw、scale、offset，业务层再做更高层融合和滤波。

### Q43：设备驱动移植如何写测试闭环？

**回答：** 先最小读 ID，再验证配置寄存器、数据读取、中断、buffer、异常拔插和长稳。

**底层原理：** 驱动移植是硬件资源、总线协议和内核子系统三者闭环。

**实际应用：** 每个接口都保留 dmesg、工具命令、波形或寄存器 dump，方便后续板型复用。

### Q44：Linux 驱动新增设备时如何避免重复造轮子？

**回答：** 先查是否有标准子系统和相近驱动，再决定复用、扩展还是新增私有驱动。

**底层原理：** 内核子系统提供统一 ABI、PM、buffer、事件和工具，私有 ABI 长期维护成本高。

**实际应用：** 传感器优先 IIO/input/hwmon，音视频优先 V4L2/ALSA，网络优先 netdev，存储优先 block/mtd/mmc。

### Q45：如何讲一次 I2C/SPI/UART/ADC 传感器移植项目？

**回答：** 按原理图资源、DTS、驱动匹配、总线读写、子系统注册、用户态验证和异常处理讲。

**底层原理：** 面试考察你是否理解 Linux 设备模型和具体总线，不只是会改 DTS。

**实际应用：** 准备一个从读 chip ID 到注册 IIO/V4L2/ALSA/input 节点的完整案例。

### Q46：如何讲音视频框架能力？

**回答：** V4L2 讲 media graph、subdev、vb2 buffer 和格式协商；ALSA/ASoC 讲 DAI link、PCM、DMA 和 codec 控制。

**底层原理：** 音视频是数据流和时钟体系，不是单个驱动文件。

**实际应用：** 准备摄像头无帧、I2S 无声、视频格式不匹配或 DMA buffer 问题案例，用工具输出证明定位过程。

### Q47：字符设备、块设备、网络设备的注册差异是什么？

**回答：** 字符设备注册 cdev/file_operations，块设备注册 gendisk/request queue，网络设备注册 net_device/netdev_ops。

**底层原理：** 三类设备面对不同内核上层：VFS 字节接口、块层扇区 I/O、网络协议栈 skb。

**实际应用：** 同一个硬件若提供控制面和数据面，可能同时有字符控制节点和 netdev/media/IIO 标准数据接口。

### Q48：驱动移植如何处理电源管理？

**回答：** 要实现 runtime PM、suspend/resume、唤醒源和状态恢复，确保低功耗后设备仍可用。

**底层原理：** Linux PM core 会在系统睡眠或运行时空闲时关闭资源，驱动必须保存上下文并处理依赖。

**实际应用：** 摄像头、音频 codec、传感器和网卡都要验证 suspend/resume 后重新采集、播放或联网。

## 工程细节

字符设备常见链路：

```text
alloc_chrdev_region -> cdev_init -> cdev_add -> class_create -> device_create
```

platform driver 常见资源：reg、irq、clock、reset、gpio、pinctrl、regulator。

**Linux 子系统选型：**

| 设备类型 | 优先子系统 | 用户态入口 | 关键内核对象 |
| --- | --- | --- | --- |
| 私有控制/简单字节流 | char device | `/dev/xxx` | `cdev`、`file_operations` |
| 块存储 | block/MMC/MTD | `/dev/mmcblk*`、`/dev/sd*` | `gendisk`、request queue、blk-mq |
| 以太网/Wi-Fi 数据面 | netdev | `ip/ethtool/socket` | `net_device`、`sk_buff`、NAPI |
| 摄像头/视频编解码 | V4L2/media | `/dev/videoX`、media graph | `video_device`、`v4l2_subdev`、vb2 |
| 音频 codec/I2S/PCM | ALSA/ASoC | `aplay/arecord/amixer` | card、PCM、DAI、codec、DMA |
| ADC/IMU/光照等采样 | IIO | sysfs/iio buffer | `iio_dev`、channel、trigger |
| 按键/触摸/输入 | input | `/dev/input/eventX` | `input_dev` |
| 温度/电压/风扇 | hwmon | `/sys/class/hwmon` | hwmon device |

**I2C/SPI/UART/ADC 传感器移植流程：**

1. 对照原理图确认供电、复位、中断、总线号、地址/片选和电平。
2. 在 DTS 中添加节点和 `compatible`，补齐 regulator、reset-gpios、interrupts、pinctrl。
3. 在 probe 中读 chip ID，建立最小通信闭环。
4. 选择 IIO/input/hwmon/V4L2/ALSA 等标准子系统，不优先自造私有字符设备。
5. 验证用户态工具链：`i2cdetect`、`v4l2-ctl`、`media-ctl`、`arecord/aplay`、IIO tools。
6. 覆盖 suspend/resume、设备掉线、错误恢复、长稳和多实例。

## 体系讲义

Linux 驱动要同时面对硬件资源、内核子系统和用户态接口。probe/remove 是生命周期入口，设备树是资源描述入口。

## 项目表达

可以讲一个驱动 probe 失败、用户态读写异常、中断丢失或资源释放问题。强调日志、设备树、内核 API 和硬件信号的联合定位。

## 参考资料

- [Linux kernel docs: Platform Devices and Drivers](https://docs.kernel.org/driver-api/driver-model/platform.html)
- [Linux kernel docs: Driver API](https://docs.kernel.org/driver-api/index.html)
- [Linux kernel docs: V4L2 userspace API](https://docs.kernel.org/userspace-api/media/v4l/v4l2.html)
- [Linux kernel docs: V4L2 driver API](https://docs.kernel.org/driver-api/media/v4l2-core.html)
- [Linux kernel docs: ALSA SoC layer](https://docs.kernel.org/sound/soc/index.html)
- [Linux kernel docs: I2C client drivers](https://docs.kernel.org/i2c/writing-clients.html)
- [Linux kernel docs: SPI](https://docs.kernel.org/spi/index.html)
- [Linux kernel docs: IIO subsystem](https://docs.kernel.org/driver-api/iio/index.html)
- [Linux kernel docs: Network device drivers](https://docs.kernel.org/networking/netdevices.html)

## 复习任务

- [ ] 画出 platform device 与 driver 匹配流程。
- [ ] 能说明字符设备注册流程。
- [ ] 准备一个驱动 probe 失败排查案例。
