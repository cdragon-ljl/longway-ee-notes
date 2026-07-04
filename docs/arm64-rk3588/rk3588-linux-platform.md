# RK3588 Linux 平台

<!-- kb:topic -->

## 面试卡片

**一句话回答：** RK3588 是面向高性能边缘计算和多媒体场景的 ARM64 SoC，面试中重点不是背参数，而是能讲清 CPU/GPU/NPU/VPU/ISP、内存、IOMMU、电源域、时钟和 Linux 驱动/BSP 的关系。

**典型问题：**

- RK3588 bring-up 关注哪些模块？
- NPU/VPU 这类硬件如何接入 Linux？
- 设备树里哪些节点容易出问题？

**追问入口：**

- DMA/IOMMU。
- media pipeline。
- clock/reset/power domain。

**易错点：**

- 只说芯片很强，不会说平台调试点。
- 忽略 vendor BSP 和 mainline kernel 差异。

## 面试问题与解答

### Q1：RK3588 平台能力面试重点是什么？

**回答：** 重点不是背参数，而是理解 CPU/GPU/NPU/VPU/ISP、内存、IOMMU、时钟电源和 Linux BSP 的关系。

**底层原理：** 复杂 SoC 由多个硬件 IP 和内核子系统协同，不是单个驱动问题。

**实际应用：** 项目表达要围绕启动、设备树、驱动 probe、buffer 和性能数据展开。

### Q2：RK3588 的大小核对软件有什么影响？

**回答：** 任务调度、性能、功耗和热管理会受到大小核拓扑影响。

**底层原理：** ARM big.LITTLE 通过不同核心能力和 cpufreq/cpuidle 平衡性能功耗。

**实际应用：** AI/多媒体任务可绑定或调优 CPU 亲和性，避免后台任务抢占关键线程。

### Q3：NPU 接入 Linux 通常涉及哪些层？

**回答：** 涉及内核驱动、IOMMU/DMA、用户态 runtime、模型转换、buffer 管理和调度队列。

**底层原理：** NPU 任务从用户态提交到内核，硬件通过 DMA 访问模型和 tensor buffer。

**实际应用：** 推理超时要看 runtime 日志、驱动 dmesg、IOMMU fault、频率和内存带宽。

### Q4：VPU/视频编解码链路关注什么？

**回答：** 关注 codec 驱动、用户态库、DMA buffer、格式、分辨率、帧率和内存带宽。

**底层原理：** 视频硬件通常通过 V4L2 M2M、专用库或厂商框架管理 buffer 流转。

**实际应用：** 花屏、卡顿、延迟高时查格式协商、stride、cache、IOMMU 和调度负载。

### Q5：ISP/摄像头链路为什么复杂？

**回答：** 它涉及 sensor、MIPI CSI、ISP、media graph、时钟、电源、格式和用户态采集。

**底层原理：** Linux media framework 用多个 subdev 组成 pipeline，异步绑定和格式传播都可能失败。

**实际应用：** 摄像头无帧时先读 sensor ID，再看 media-ctl graph、dmesg、MIPI 错误计数。

### Q6：IOMMU 在 RK3588 中有什么价值？

**回答：** IOMMU 把设备 DMA 地址映射到内存，提供隔离、连续地址视图和错误报告。

**底层原理：** 多媒体/NPU 设备需要访问大 buffer，IOMMU 可减少物理连续内存压力。

**实际应用：** IOMMU fault 日志能提示设备访问了未映射或越界 buffer。

### Q7：CMA 为什么常出现在多媒体问题里？

**回答：** CMA 提供大块连续内存给 DMA 设备，过小会导致 buffer 分配失败。

**底层原理：** 某些硬件或 DMA 路径仍需要物理连续或长期映射内存。

**实际应用：** 4K 视频、摄像头多路和 NPU 并发时要调 CMA 大小并监控内存碎片。

### Q8：clock tree 调试怎么看？

**回答：** 看 debugfs clock summary、设备树 clock 配置、驱动 set rate 和实际硬件输出。

**底层原理：** 外设性能和可用性依赖父时钟、分频和 gate 状态。

**实际应用：** 摄像头帧率异常、SPI 速率不对、NPU 性能低都可能是 clock 配置问题。

### Q9：power domain 对驱动有什么影响？

**回答：** 外设所在电源域未开启时寄存器访问可能超时或 fault，resume 后状态可能丢失。

**底层原理：** SoC 用 power domain 管理模块电源，Linux genpd 协调消费者。

**实际应用：** probe 或 runtime PM 中要正确获取电源域，调试时看 genpd 状态和 dmesg。

### Q10：pinctrl/regulator/reset 常见问题有哪些？

**回答：** 引脚复用错、供电电压错、复位极性错会导致外设无法通信或状态异常。

**底层原理：** 设备树用 phandle 把驱动和板级资源连接，任一属性错都会影响 probe。

**实际应用：** 读不到芯片 ID 时同时查电源、复位、pinmux 和总线波形。

### Q11：vendor BSP 和 mainline 如何取舍？

**回答：** vendor BSP 硬件支持完整但补丁重，mainline 维护好但特性可能不全。

**底层原理：** 产品交付、长期维护和安全更新之间需要平衡。

**实际应用：** 量产可基于 vendor BSP，关键补丁分层管理，同时评估向 LTS/mainline 迁移。

### Q12：RK3588 以太网调试关注什么？

**回答：** 关注 MAC/PHY、RGMII/RMII 时序、tx/rx delay、reset、clock、MDIO 和驱动配置。

**底层原理：** 高速以太网链路对板级时序和 PHY 配置敏感。

**实际应用：** link 不起或丢包高时用 ethtool、mdio、抓包和示波器联合排查。

### Q13：PCIe/USB bring-up 关注什么？

**回答：** 关注 PHY、时钟、复位、电源、lane、设备树模式和驱动日志。

**底层原理：** 高速接口由控制器、PHY 和板级信号完整性共同决定。

**实际应用：** 枚举失败要查电源时序、reset、refclk、lane 配置和内核 LTSSM/USB 日志。

### Q14：显示链路如何分层？

**回答：** 从 framebuffer/DRM、VOP、bridge、panel、backlight、pinctrl 和电源逐层看。

**底层原理：** DRM/KMS 用 crtc、encoder、connector、plane 抽象显示管线。

**实际应用：** 黑屏时查背光、电源、panel init、时序、DRM state 和 dmesg。

### Q15：thermal 对高性能 SoC 有什么影响？

**回答：** 温度会触发降频、限功耗或关机保护，影响 NPU/CPU/GPU 持续性能。

**底层原理：** thermal zone、cooling device 和 cpufreq/devfreq 共同管理热。

**实际应用：** 性能压测要记录温度、频率和功耗，否则峰值性能不代表持续能力。

### Q16：RK3588 rootfs/SDK 版本如何管理？

**回答：** 要绑定 kernel、dtb、modules、firmware、用户态库和 runtime 版本。

**底层原理：** 多媒体/NPU 用户态库常与内核驱动 ABI 强相关。

**实际应用：** 升级 kernel 时同步验证 NPU runtime、MPP、camera engine 和显示库。

### Q17：如何分析多媒体性能瓶颈？

**回答：** 同时看 CPU、NPU/VPU 频率、内存带宽、buffer 拷贝、IOMMU fault、帧率和延迟。

**底层原理：** 视频/AI pipeline 是跨硬件队列和用户态进程的数据流。

**实际应用：** 用 trace、perf、厂商工具和帧时间戳找瓶颈段，而不是只看 top。

### Q18：如何做 RK3588 设备树适配？

**回答：** 从参考板 DTS 继承，按原理图修改电源、GPIO、pinctrl、总线、外设节点和 reserved-memory。

**底层原理：** DTS 是板级硬件事实的表达，必须和原理图及 BOM 对齐。

**实际应用：** 每改一个外设都用最小测试验证，避免一次性大改后无法定位。

### Q19：如何处理闭源固件或用户态库依赖？

**回答：** 记录版本、来源、接口、许可证和与内核/驱动的匹配关系，纳入发布包。

**底层原理：** 复杂 SoC 常有 firmware、runtime 和专用库，缺失或版本错会导致硬件不可用。

**实际应用：** NPU、Wi-Fi/BT、ISP、VPU 的固件和库要在 CI/镜像构建中显式校验。

### Q20：面试如何讲 RK3588 项目经验？

**回答：** 讲一个具体链路，如摄像头、显示、NPU、以太网或启动，覆盖 DTS、驱动、用户态和性能。

**底层原理：** 资深能力在于跨子系统定位，而不是只会运行 demo。

**实际应用：** 准备 dmesg、media graph、perf/trace、抓包或版本矩阵作为证据。

### Q21：RK3588 AI 部署完整链路是什么？

**回答：** 通常从训练框架模型导出 ONNX，再用 RKNN-Toolkit2 转换、量化、生成 RKNN，最后在板端用 RKNN Runtime 调用 NPU 推理。

**底层原理：** 训练框架图、ONNX 中间表示、RKNN 编译图和 NPU runtime 分属不同阶段，每阶段都有算子、精度和 layout 约束。

**实际应用：** 项目中要把模型版本、转换脚本、量化数据集、runtime 版本和板端测试程序纳入同一个 release。

### Q22：为什么常用 ONNX 作为中间格式？

**回答：** ONNX 提供跨框架的计算图表示，便于从 PyTorch、TensorFlow 等训练框架进入部署工具链。

**底层原理：** ONNX 描述算子、张量形状、权重和图结构，但不同 runtime 对 opset 和算子属性支持不同。

**实际应用：** 导出模型后先用 ONNX Runtime 跑一组 golden input，确认导出前后输出一致，再进入 RKNN 转换。

### Q23：RKNN 模型转换主要检查什么？

**回答：** 检查输入输出节点、shape、layout、opset、算子支持、预处理参数和动态 shape 支持情况。

**底层原理：** NPU 编译器需要把通用计算图映射到硬件支持的算子和内存布局，不支持的算子会 fallback 或转换失败。

**实际应用：** 转换日志必须归档，遇到 unsupported op 时优先改模型结构或在前后处理中实现，不要只在板端调试。

### Q24：量化为什么会影响精度？

**回答：** 量化把浮点权重和激活映射到低比特整数，范围和 scale 估计不准会造成饱和或分辨率不足。

**底层原理：** INT8 量化用 scale/zero point 表示实数，校准数据决定激活范围，异常分布会影响误差。

**实际应用：** 分类、检测、分割模型量化后要用验证集比较 mAP、top1、IoU 或业务指标，而不只看能否运行。

### Q25：校准集应该如何选择？

**回答：** 校准集要覆盖真实部署输入分布、光照、角度、尺寸、背景和异常场景，数量不必巨大但必须有代表性。

**底层原理：** 后训练量化用校准样本统计激活范围，分布偏差会导致线上输入落出量化范围。

**实际应用：** 摄像头模型要从目标设备采集校准图，避免只用训练集或网络图片导致板端精度下降。

### Q26：混合量化适合什么场景？

**回答：** 当全 INT8 精度损失过大时，可让敏感层保留更高精度，平衡性能和精度。

**底层原理：** 不同层对量化误差敏感度不同，首层、末层、检测头或特殊算子常更脆弱。

**实际应用：** 先定位精度掉点层，再做混合量化或模型结构调整，记录性能和精度 trade-off。

### Q27：模型输入预处理为什么必须和训练一致？

**回答：** 尺寸、颜色空间、归一化、均值方差、通道顺序和 letterbox 方式不一致，会让模型输入分布变化。

**底层原理：** 神经网络对输入分布敏感，部署端预处理是模型图外的一部分。

**实际应用：** YOLO 类模型常见错误是 RGB/BGR、NCHW/NHWC、0-1/0-255 和 padding 坐标还原不一致。

### Q28：后处理为什么也影响部署正确性？

**回答：** NMS、阈值、坐标缩放、anchor/grid 解码和类别映射错误会让正确推理输出变成错误业务结果。

**底层原理：** 很多模型把解码逻辑留在模型外，runtime 输出只是中间张量。

**实际应用：** 检测模型板端结果异常时要同时比较 raw output 和后处理结果，逐层对齐 PC 端脚本。

### Q29：如何做板端精度回归？

**回答：** 用固定 golden dataset 在 PC 原模型、ONNX、RKNN 模拟器和板端 runtime 间逐级对比输出。

**底层原理：** 逐级对比能把误差定位在导出、转换、量化、runtime 或前后处理某一阶段。

**实际应用：** CI 中保留若干典型输入和预期结果，每次模型或 runtime 升级都跑精度回归。

### Q30：NPU 性能 profiling 看哪些指标？

**回答：** 看单帧端到端延迟、NPU 执行时间、CPU 前后处理、内存拷贝、帧率、温度和频率。

**底层原理：** 用户感知性能由整条 pipeline 决定，NPU kernel 时间只是其中一段。

**实际应用：** 优化时先拆分 preprocess、inference、postprocess、display/encode，避免只盯 NPU TOPS。

### Q31：零拷贝在 AI pipeline 中有什么价值？

**回答：** 零拷贝减少摄像头、预处理、NPU、显示/编码之间的内存复制，降低延迟和带宽占用。

**底层原理：** 多媒体 pipeline 常通过 dma-buf、ION/CMA、DRM/V4L2 buffer 在设备间共享物理页或 IOMMU 映射。

**实际应用：** 摄像头实时检测应尽量让 V4L2 buffer 直接进入 RGA/NPU，减少 CPU memcpy 和 cache 同步。

### Q32：RGA 在 AI 部署中常做什么？

**回答：** RGA 常用于 resize、crop、color convert、rotate 等图像预处理加速。

**底层原理：** 图像预处理若由 CPU 完成，会占用大量内存带宽和时间；专用硬件可提升吞吐。

**实际应用：** 摄像头输入 NV12，模型需要 RGB 640x640 时，可用 RGA 做格式转换和缩放。

### Q33：CPU/GPU/NPU fallback 怎么设计？

**回答：** 当某些算子 NPU 不支持或 NPU 资源不足时，需要定义 CPU/GPU fallback 的性能和精度边界。

**底层原理：** 异构部署涉及算子切分、内存同步和不同计算后端的数据 layout。

**实际应用：** 实时产品不应让关键路径静默 fallback 到 CPU 后超时，应在日志和监控里暴露 fallback。

### Q34：多模型并发部署要注意什么？

**回答：** 要关注 NPU 调度、内存峰值、输入队列、优先级、热降频和端到端延迟。

**底层原理：** 多个模型共享 NPU、DDR、IOMMU 和 CPU 前后处理资源，瓶颈可能在任一环。

**实际应用：** 人脸检测 + 识别 + 行为分析并发时，要用队列和丢帧策略保证关键模型优先。

### Q35：动态 shape 和固定 shape 如何取舍？

**回答：** 固定 shape 编译优化更充分、部署更可控；动态 shape 灵活但可能增加编译和运行复杂度。

**底层原理：** NPU 编译器通常对已知尺寸能做更好的内存规划和算子调度。

**实际应用：** 摄像头实时模型优先固定输入尺寸，离线多尺寸处理才考虑动态 shape 或多模型方案。

### Q36：模型转换失败怎么排查？

**回答：** 先看转换日志的 unsupported op、shape 推断错误、opset 不匹配和输入节点设置，再回到 ONNX 简化或改模型。

**底层原理：** 部署工具链对训练框架的所有算子并非完全支持，图优化也可能改变结构。

**实际应用：** 常用步骤是 onnx.checker、onnxsim、固定 batch/shape、替换不支持算子、导出更低 opset。

### Q37：量化后检测框漂移怎么定位？

**回答：** 比较浮点和量化模型的 raw output、置信度分布、NMS 前候选框和坐标解码。

**底层原理：** 框漂移可能来自量化误差，也可能来自预处理比例、letterbox padding 或后处理 scale 错误。

**实际应用：** 用同一张图逐级 dump 输出，先证明前后处理一致，再判断是否需要混合量化或保留检测头精度。

### Q38：AI 部署如何管理版本兼容？

**回答：** 需要绑定模型文件、转换工具、runtime、驱动、固件、前后处理代码和数据集版本。

**底层原理：** NPU 工具链和内核驱动/用户态库 ABI 可能强相关，单独升级会引入不可复现问题。

**实际应用：** 发布包中记录 RKNN-Toolkit2 版本、rknpu2/runtime 版本、模型 hash 和量化配置。

### Q39：AI 应用如何做异常恢复？

**回答：** 要处理模型加载失败、NPU 超时、IOMMU fault、输入队列堆积、内存不足和温度降频。

**底层原理：** AI pipeline 是异步多缓冲系统，任一环节失败都可能造成整条链路阻塞。

**实际应用：** 生产系统应有 watchdog、队列水位、降帧、fallback 和错误码上报，不应只让推理线程退出。

### Q40：面试如何讲 RK3588 AI 部署项目？

**回答：** 按模型来源、转换量化、板端 pipeline、性能精度数据、问题定位和上线监控讲。

**底层原理：** 资深能力体现在打通训练到部署闭环，并能解释精度、性能、内存和稳定性的 trade-off。

**实际应用：** 准备一个量化精度下降、NPU 超时、前处理错误或多模型性能优化案例，给出数据和工具链版本。

## 工程细节

平台排查常看：

- `dmesg` 驱动 probe 日志。
- `/proc/device-tree` 和 `/sys/kernel/debug`。
- clock、reset、regulator、pinctrl、iommu 节点。
- vendor SDK 的补丁和内核配置。

**AI 部署流水线：**

```text
训练框架模型
  -> 导出 ONNX / 静态 shape 固化
  -> PC 侧 ONNX golden output 校验
  -> RKNN-Toolkit2 转换 / 量化 / 编译
  -> RKNN 模拟器或 PC 侧转换结果校验
  -> 板端 RKNN Runtime 推理
  -> 前处理 / NPU / 后处理 / 显示或业务闭环 profiling
```

**AI 部署检查表：**

| 阶段 | 必查项 | 常见问题 |
| --- | --- | --- |
| 导出 | opset、输入输出节点、固定 batch/shape | 算子不支持、动态 shape 不稳定 |
| 量化 | 校准集、scale、敏感层、混合量化 | 精度掉点、检测框漂移 |
| 前处理 | RGB/BGR、NCHW/NHWC、resize、letterbox | PC 和板端结果不一致 |
| Runtime | rknpu2/rknn runtime 版本、IOMMU、CMA | load 失败、NPU timeout、IOMMU fault |
| 性能 | preprocess/inference/postprocess 拆分计时 | 只优化 NPU，忽略 CPU 拷贝和后处理 |
| 发布 | 模型 hash、转换脚本、数据集版本 | 版本不可复现 |

## 体系讲义

复杂 SoC 的 Linux 适配不是单个驱动问题，而是多个子系统协同：电源管理、时钟、DMA、IOMMU、media、display、network、storage。设备树是硬件描述入口。

## 项目表达

可以讲一个摄像头、显示、NPU 推理、以太网或存储调试案例。要强调你如何从日志、设备树、驱动 probe 和硬件信号逐层定位。

## 参考资料

- [Rockchip RK3588 product page](https://www.rock-chips.com/a/en/products/RK35_Series/2022/0926/1660.html)
- [Rockchip open source wiki](https://opensource.rock-chips.com/wiki_Main_Page)
- [Rockchip RKNN-Toolkit2](https://github.com/airockchip/rknn-toolkit2)
- [Rockchip RKNPU2 runtime](https://github.com/airockchip/rknpu2)
- [ONNX Runtime: Quantization](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html)
- [ONNX: Open Neural Network Exchange](https://onnx.ai/)

## 复习任务

- [ ] 梳理 RK3588 平台关键子系统。
- [ ] 准备一个设备树节点错误导致驱动失败的案例。
- [ ] 能解释 IOMMU 在多媒体/DMA 场景的价值。
