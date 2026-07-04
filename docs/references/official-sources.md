# 官方资料索引

> 本页只放优先级较高的官方资料、规范和源码入口。复习时先读本知识库的回答，再回到官方资料核对术语、边界条件和 API 细节。

## C/C++ 与工具链

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| `volatile` | [GCC: When is a Volatile Object Accessed?](https://gcc.gnu.org/onlinedocs/gcc/Volatiles.html) | 核对编译器对 volatile 访问的保证边界 |
| C++ 对象生命周期 | [C++ draft: Object lifetime](https://eel.is/c++draft/basic.life) | 复习 placement new、析构、静态对象等生命周期问题 |
| 链接脚本 | [GNU ld: Linker Scripts](https://sourceware.org/binutils/docs/ld/Scripts.html) | 复习 section、memory region、符号和启动地址 |
| GCC 链接选项 | [GCC: Link Options](https://gcc.gnu.org/onlinedocs/gcc/Link-Options.html) | 排查静态库顺序、入口符号、运行库链接问题 |

## MCU 与处理器架构

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| Cortex-M NVIC | [Arm CMSIS-Core NVIC API](https://arm-software.github.io/CMSIS_6/latest/Core/group__NVIC__gr.html) | 复习中断使能、挂起、优先级和 CMSIS API |
| Cortex-M Core | [Arm Cortex-M4 Generic User Guide](https://developer.arm.com/documentation/dui0553/latest/) | 核对异常、栈帧、NVIC、SysTick 等处理器行为 |
| RISC-V 特权架构 | [RISC-V unified DB: Machine-Level ISA](https://riscv-software-src.github.io/riscv-unified-db/manual/html/isa/isa_20240411/chapters/machine.html) | 复习 `mtvec/mcause/mepc/mstatus/mie/mip` |
| UART | [Espressif ESP-IDF: UART](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/peripherals/uart.html) | 复习 baud、data bits、parity、stop bits、FIFO、RS485 模式 |
| I2C | [NXP UM10204: I2C-bus specification](https://www.nxp.com/docs/en/user-guide/UM10204.pdf) | 复习 SDA/SCL、START/STOP、ACK/NACK、地址、速率和仲裁 |
| SPI | [Linux kernel docs: SPI summary](https://docs.kernel.org/spi/spi-summary.html) | 复习 SCLK/MOSI/MISO/CS、CPOL/CPHA、chip select 和事务语义 |
| CAN/CAN FD | [Linux kernel docs: SocketCAN](https://docs.kernel.org/networking/can.html) | 复习 classic CAN、CAN FD、DLC、MTU、bitrate、错误状态和用户态调试 |
| CAN 控制器 | [Zephyr docs: CAN controller](https://docs.zephyrproject.org/latest/hardware/peripherals/can/controller.html) | 复习 CAN 控制器 API、经典帧、CAN FD、过滤器和错误状态 |
| MCUboot | [MCUboot: Bootloader design](https://docs.mcuboot.com/design.html) | 复习 bootloader、image slot、swap、trailer、签名和防回滚设计 |
| MCUboot imgtool | [MCUboot: Image tool](https://docs.mcuboot.com/imgtool.html) | 复习密钥生成、公钥集成、镜像签名、version 和 security counter |
| Zephyr OTA/DFU | [Zephyr: Over-the-Air Update](https://docs.zephyrproject.org/latest/services/device_mgmt/ota.html) | 复习 OTA、MCUboot、signed image、secondary slot 和升级流程 |
| ESP-IDF OTA | [ESP-IDF: Over The Air Updates](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/system/ota.html) | 复习 ESP32 OTA 分区、下载、验证、回滚和 API 语义 |
| ESP Secure Boot | [ESP-IDF: Secure Boot v2](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/security/secure-boot-v2.html) | 复习安全启动、签名验证和 eFuse/root of trust 思路 |

## RTOS

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| FreeRTOS 任务状态 | [FreeRTOS: Task states](https://www.freertos.org/Documentation/02-Kernel/02-Kernel-features/01-Tasks-and-co-routines/02-Task-states) | 复习 Running/Ready/Blocked/Suspended 和调度触发 |
| FreeRTOS API | [FreeRTOS-Kernel `task.h`](https://github.com/FreeRTOS/FreeRTOS-Kernel/blob/main/include/task.h) | 核对 task notification、调度控制、栈水位等 API |
| Zephyr 调度 | [Zephyr: Scheduling](https://docs.zephyrproject.org/latest/kernel/services/scheduling/index.html) | 复习线程状态、优先级、抢占和 cooperative/preemptive |
| Zephyr 设备模型 | [Zephyr: Device Driver Model](https://docs.zephyrproject.org/latest/kernel/drivers/index.html) | 复习 device、devicetree、driver API 和初始化 |

## Linux、BSP 与网络

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| Linux platform driver | [Linux kernel docs: Platform Devices and Drivers](https://docs.kernel.org/driver-api/driver-model/platform.html) | 复习 platform device/driver 匹配、probe/remove |
| Linux 设备树 | [Linux kernel docs: Devicetree](https://docs.kernel.org/devicetree/index.html) | 核对 binding、compatible、DTS/DTB/overlay |
| V4L2 | [Linux kernel docs: V4L2 userspace API](https://docs.kernel.org/userspace-api/media/v4l/v4l2.html) | 复习摄像头、视频节点、format、buffer、streaming 流程 |
| V4L2 驱动 | [Linux kernel docs: V4L2 driver API](https://docs.kernel.org/driver-api/media/v4l2-core.html) | 复习 video_device、v4l2_subdev、vb2、media controller |
| ALSA / ASoC | [Linux kernel docs: ALSA SoC Layer](https://docs.kernel.org/sound/soc/index.html) | 复习 CPU DAI、Codec DAI、Machine driver、PCM DMA |
| I2C 驱动 | [Linux kernel docs: Writing I2C Clients](https://docs.kernel.org/i2c/writing-clients.html) | 复习 I2C client、probe、设备树匹配和寄存器访问 |
| SPI 驱动 | [Linux kernel docs: SPI](https://docs.kernel.org/spi/index.html) | 复习 SPI controller/device、mode、片选和传输 |
| IIO / ADC | [Linux kernel docs: IIO subsystem](https://docs.kernel.org/driver-api/iio/index.html) | 复习 ADC、IMU、触发采样、buffer 和 channel |
| netdev | [Linux kernel docs: Network device drivers](https://docs.kernel.org/networking/netdevices.html) | 复习 net_device、NAPI、skb 和网络设备注册 |
| SocketCAN | [Linux kernel docs: CAN networking](https://docs.kernel.org/networking/can.html) | 复习 CAN/CAN FD、SocketCAN、错误帧和用户态调试 |
| RS485 | [Linux kernel docs: Serial RS485](https://docs.kernel.org/driver-api/serial/serial-rs485.html) | 复习 Linux 串口 RS485 模式和方向控制 |
| U-Boot | [U-Boot documentation](https://docs.u-boot.org/en/latest/) | 复习 SPL、U-Boot shell、bootargs、镜像加载 |
| Linux socket | [Linux man-pages: socket(7)](https://man7.org/linux/man-pages/man7/socket.7.html) | 复习 socket option、错误语义、buffer、blocking 行为 |
| epoll | [Linux man-pages: epoll(7)](https://man7.org/linux/man-pages/man7/epoll.7.html) | 复习 LT/ET、ready list、非阻塞 I/O 搭配 |
| TCP | [RFC 9293: Transmission Control Protocol](https://www.rfc-editor.org/rfc/rfc9293) | 复习 TCP 字节流、连接状态、可靠传输语义 |
| POSIX mutex | [POSIX `pthread_mutex_lock`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/pthread_mutex_lock.html) | 核对 mutex 行为、错误码和死锁相关语义 |
| EtherCAT | [EtherCAT Technology Group: EtherCAT Technology](https://www.ethercat.org/en/technology.html) | 复习 EtherCAT on-the-fly、PDO/SDO、分布式时钟和工业实时通信 |

## RK3588 / Rockchip

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| RK3588 产品资料 | [Rockchip RK3588 product page](https://www.rock-chips.com/a/en/products/RK35_Series/2022/0926/1660.html) | 了解 CPU/GPU/NPU/VPU/ISP 等平台能力 |
| Rockchip 开源入口 | [Rockchip open source wiki](https://opensource.rock-chips.com/wiki_Main_Page) | 查找 SDK、U-Boot、kernel、multimedia 等入口 |
| RKNN-Toolkit2 | [Rockchip RKNN-Toolkit2](https://github.com/airockchip/rknn-toolkit2) | 复习 RKNN 模型转换、量化、仿真和部署工具链 |
| RKNPU2 Runtime | [Rockchip RKNPU2](https://github.com/airockchip/rknpu2) | 复习板端 NPU runtime、示例和驱动/库版本关系 |
| ONNX | [ONNX official site](https://onnx.ai/) | 复习跨框架模型中间表示、opset 和模型导出 |
| ONNX Runtime 量化 | [ONNX Runtime: Quantization](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html) | 复习静态/动态量化、校准、精度调试和性能权衡 |

## AI 辅助开发

| 主题 | 资料 | 用法 |
| --- | --- | --- |
| Prompt engineering | [OpenAI Docs: Prompt engineering](https://platform.openai.com/docs/guides/prompt-engineering) | 复习如何给模型明确目标、上下文、约束和输出格式 |
| Function calling | [OpenAI Docs: Function calling](https://platform.openai.com/docs/guides/function-calling) | 理解模型如何选择并调用外部工具或结构化函数 |
| File search / RAG | [OpenAI Docs: File search](https://platform.openai.com/docs/guides/tools-file-search) | 复习检索增强生成如何结合私有资料回答问题 |
| Claude 提示词 | [Anthropic Docs: Prompt engineering overview](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview) | 对比通用提示词方法和多轮任务拆解 |
| Gemini 提示词 | [Google AI for Developers: Prompting strategies](https://ai.google.dev/gemini-api/docs/prompting-strategies) | 对比模型输入组织、示例和约束表达 |
| Copilot | [GitHub Docs: Copilot best practices](https://docs.github.com/en/copilot/using-github-copilot/best-practices-for-using-github-copilot) | 复习代码助手在编辑器内补全、解释和测试生成的边界 |
| Transformer | [Attention Is All You Need](https://arxiv.org/abs/1706.03762) | 浅层理解注意力机制、上下文和现代 LLM 的基础架构 |
| 本地模型 | [Ollama API documentation](https://github.com/ollama/ollama/blob/main/docs/api.md) | 了解本地模型服务、离线推理和隐私场景 |
