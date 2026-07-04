# 总线协议数据格式

<!-- kb:topic -->

## 面试卡片

**一句话回答：** UART、I2C、SPI、CAN 的差异首先体现在物理线、时钟来源、帧边界、寻址/仲裁、错误检测和吞吐效率上。能把一帧里每一位讲清楚，才能把驱动、逻辑分析仪波形和现场故障串起来。

**典型问题：**

- UART 几根线？8N1 一帧到底有多少位？
- I2C 为什么只需要 SDA/SCL 两根线？地址、R/W、ACK 在哪里？
- SPI 的 CPOL/CPHA 怎么影响采样？为什么经常出现错位？
- CAN 标准帧、扩展帧、CAN FD 帧各包含哪些字段？

**追问入口：**

- 物理层和数据链路层边界。
- 波特率、bit time、采样点、有效吞吐。
- ACK/NACK、CRC、仲裁、错误状态和恢复。
- 逻辑分析仪如何验证配置是否匹配。

**易错点：**

- 把 UART 波特率等同于有效应用吞吐，忽略起始位、停止位和校验位。
- 把 I2C 的 7 位地址和驱动里左移后的 8 位地址混用。
- 只记 SPI 有 MOSI/MISO/SCLK/CS，不看 CPOL/CPHA、dummy cycle 和 CS 时序。
- 把 CAN ID 当作节点地址，而不是优先级和报文语义的一部分。

## 协议总览

| 协议 | 常见信号线 | 时钟 | 典型速率 | 帧/事务边界 | 基本可靠性机制 | 典型场景 |
| --- | --- | --- | --- | --- | --- | --- |
| UART | TX、RX、GND；可选 RTS/CTS | 无共享时钟，双方约定波特率 | 9600、115200、1 Mbps 及以上，受时钟误差和线缆影响 | 起始位 + 数据位 + 可选校验 + 停止位 | 可选奇偶校验、帧错误、溢出错误，上层常加 CRC | 调试串口、模组 AT、GNSS、蓝牙/Wi-Fi 模组 |
| I2C | SDA、SCL、GND；开漏加上拉 | 控制器产生 SCL | Standard 100 kbit/s、Fast 400 kbit/s、Fm+ 1 Mbit/s、Hs 3.4 Mbit/s | START/Repeated START/STOP | 每字节 ACK/NACK、仲裁、时钟拉伸 | EEPROM、RTC、温湿度/IMU 低速配置 |
| SPI | SCLK、MOSI、MISO、CS、GND；多从设备多 CS | 主机产生 SCLK | 无统一上限，MCU 常见数 MHz 到数十 MHz | CS 有效窗口内的字流/字宽 | 基础 SPI 无 ACK/CRC，靠设备协议定义 | Flash、屏幕、ADC/DAC、以太网控制器 |
| CAN | CAN_H、CAN_L、GND；MCU 侧还需 CAN_TX/CAN_RX 到收发器 | 位同步，无独立时钟线 | 经典 CAN 常见 125 k/250 k/500 k/1 Mbit/s；CAN FD 数据段可更高 | SOF 到 EOF，加帧间隔 | 非破坏性仲裁、ACK、CRC、位填充、错误帧、bus off | 车载 ECU、BMS、工业控制、多节点实时控制 |

## 数据格式速查

### UART 8N1

```text
空闲高电平
  |
  v
START  D0 D1 D2 D3 D4 D5 D6 D7  STOP
  0    LSB ---------------- MSB   1

8N1 = 1 起始位 + 8 数据位 + 0 校验位 + 1 停止位 = 10 bit/字节
有效吞吐约等于 baud_rate * 8 / 10
```

### I2C 7 位写寄存器

```text
S | 7-bit target address | W | ACK | register | ACK | data | ACK | P
    A6 ... A0              0         8 bit             8 bit

每个字节 8 bit，MSB first，第 9 个 SCL 周期是 ACK/NACK。
```

### I2C 典型读寄存器

```text
S | address | W | ACK | register | ACK | Sr | address | R | ACK | data | NACK | P

Sr 是 repeated START，用来在不释放总线的情况下从写寄存器地址切到读数据。
```

### SPI 常见命令事务

```text
CS low
  command(8) -> address(24/32) -> dummy(N) -> data(N)
CS high

每个 SCLK 边沿都可能同时移出 MOSI、移入 MISO。
字宽、bit order、dummy cycle、CS hold/setup 都由具体器件协议决定。
```

### 经典 CAN 标准数据帧

```text
SOF | 11-bit ID | RTR | IDE | r0 | DLC | DATA(0..8B) | CRC | CRCdel | ACK | ACKdel | EOF | IFS
 1       11       1     1    1    4        0..64 bit     15      1      1      1      7     3

ID 越小优先级越高。发送者在 ACK slot 发隐性位，任一正确接收节点可拉成显性位确认。
```

## 面试问题与解答

### Q1：为什么面试里要能讲清楚总线“一帧包含哪些位”？

**回答：** 因为帧格式决定驱动配置、波形解码、有效吞吐和错误定位。只会说“用 UART/I2C/SPI/CAN 通信”不够，资深工程师要能解释起始条件、地址、数据、ACK、CRC、采样边沿和帧间隔。

**底层原理：** 外设控制器本质上是在规定的位时序下把寄存器/FIFO 中的数据序列化到引脚，再从引脚采样反序列化。任何一位的含义不匹配，接收方就会得到错帧、NACK、CRC 错或无响应。

**实际应用：** 用逻辑分析仪抓到一段 I2C 波形时，要能指出 START、地址、R/W、ACK、寄存器地址和数据；抓到 CAN 波形时，要知道 ID、DLC、DATA、ACK 和错误帧分别对应哪类问题。

### Q2：UART 通信最少需要几根线？可选线有什么作用？

**回答：** UART 点对点通信最少需要 TX、RX、GND 三根参考连接；单向发送可只接 TX、GND。可选 RTS/CTS 用于硬件流控，DTR/DSR 在传统串口或模组场景中用于状态控制。

**底层原理：** UART 的 TX/RX 是单端逻辑信号，收发双方没有共享时钟，必须共地并约定电平、波特率、数据位、校验和停止位。RTS/CTS 通过额外信号告诉对方“我还能不能继续接收”。

**实际应用：** MCU 接 GNSS 模组通常 TX/RX/GND 足够；高速日志或蜂窝模组大包传输可能需要 RTS/CTS；长距离或强干扰环境不要直接拉 TTL UART，应加 RS232/RS485/CAN 等物理层。

### Q3：UART 的 8N1 一帧包含哪些位？

**回答：** 8N1 表示 8 个数据位、无校验、1 个停止位；实际线上一帧通常是 1 个起始位、8 个数据位、1 个停止位，总共 10 bit。

**底层原理：** UART 空闲一般为高电平，起始位为低电平，用下降沿让接收端重新同步。数据位常见为 LSB first，停止位回到高电平，为下一帧提供恢复时间。

**实际应用：** 115200 8N1 的理论字节吞吐不是 115200 B/s，而是约 115200 / 10 = 11520 B/s，再扣除协议头、CRC、任务调度和缓冲等待，应用吞吐会更低。

### Q4：UART 波特率和有效吞吐如何计算？

**回答：** 波特率表示每秒符号数；在普通二进制 UART 中可近似看成 bit/s。有效吞吐要扣除起始位、校验位、停止位和上层协议开销。

**底层原理：** 例如 8E1 是 1 start + 8 data + 1 parity + 1 stop = 11 bit/字节，有效数据效率为 8/11。若再加协议帧头、长度、CRC 和转义，实际有效载荷比例继续下降。

**实际应用：** OTA 或日志导出前要估算传输时间：1 MB 数据用 921600 8N1 理论上至少约 1 MB * 10 / 921600 = 11.4 秒，实际可能因流控、Flash 写入和重传更长。

### Q5：UART 为什么会出现帧错误、校验错误和溢出错误？

**回答：** 帧错误通常来自停止位采样不对，校验错误来自数据位或校验位不匹配，溢出错误来自软件取数慢于硬件接收速度。

**底层原理：** UART 接收器按本地时钟在每个 bit 中间采样。双方波特率误差、干扰、电平不匹配或中断延迟都会让采样位置漂移或 FIFO 填满。

**实际应用：** 串口乱码先核对波特率、数据位、校验、停止位、电平和地线；偶发丢包则看 RX FIFO 阈值、ISR 延迟、DMA idle 接收和 ring buffer 容量。

### Q6：UART 的奇偶校验能不能保证数据可靠？

**回答：** 不能。奇偶校验只能发现一部分奇数个 bit 翻转，不能定位错误，也不能发现所有偶数个 bit 错误。

**底层原理：** 奇偶校验本质是 1 bit 冗余，表达数据中 1 的个数为奇数还是偶数。它覆盖能力弱，适合快速发现简单错误，不适合作为完整数据完整性机制。

**实际应用：** 工程协议常在 UART 上层加帧头、长度、序号、CRC16/CRC32、超时和重传；Modbus RTU 就是在串口帧之外增加地址、功能码和 CRC。

### Q7：UART、USART、RS232、RS485 是什么关系？

**回答：** UART/USART 是控制器或通信逻辑，定义异步/同步串行收发；RS232、RS485 是外部物理层电气接口。UART 可以通过不同收发器变成 TTL 串口、RS232 或 RS485。

**底层原理：** UART 关心起始位、数据位、校验、停止位和 FIFO；RS485 关心差分 A/B、终端、偏置和半双工方向控制；RS232 关心电平极性和电压范围。

**实际应用：** MCU 的 TX/RX 接 USB 转串口是 TTL UART；接 MAX3232 是 RS232；接 485 收发器并控制 DE/RE 就是 RS485 半双工总线。

### Q8：I2C 为什么只需要 SDA 和 SCL 两根信号线？

**回答：** I2C 使用 SDA 传数据、SCL 传时钟，多个器件共享这两根开漏线，每个目标设备通过地址区分。

**底层原理：** 开漏输出只能主动拉低，释放后由上拉电阻拉高，形成 wired-AND。这样多个设备可以共享总线，并支持 ACK、仲裁和时钟拉伸。

**实际应用：** 一组 SDA/SCL 可以挂 EEPROM、RTC、温度传感器和 IO 扩展器，但要检查地址冲突、总线电容、上拉电阻和电平兼容。

### Q9：I2C 的 START 和 STOP 条件是什么？

**回答：** SCL 为高时，SDA 从高到低是 START；SCL 为高时，SDA 从低到高是 STOP。Repeated START 是不释放总线直接开始下一段事务。

**底层原理：** 正常数据位只允许在 SCL 低电平期间变化，SCL 高电平期间 SDA 的特殊跳变就被定义成事务边界。

**实际应用：** 读寄存器通常先写寄存器地址，再发 repeated START 切到读方向。如果误发 STOP，有些器件会把内部地址指针或状态机复位，导致读错。

### Q10：I2C 7 位地址帧包含哪些位？

**回答：** START 后发送 7 位目标地址，再发送 1 位 R/W；R/W 为 0 表示写，为 1 表示读。随后第 9 个时钟周期由接收方 ACK 或 NACK。

**底层原理：** I2C 每个字节都是 8 bit，MSB first，且每字节后都有 1 bit 应答。7 位地址和 R/W 组成线上第一个 8 bit，所以很多驱动里会出现“7 位地址”和“左移后的 8 位地址”两个表示。

**实际应用：** 数据手册写地址 `0x68` 通常指 7 位地址；线上写地址字节是 `0xD0`，读地址字节是 `0xD1`。驱动 API 如果要求 7 位地址，就不要手动左移。

### Q11：I2C 写寄存器和读寄存器的典型事务长什么样？

**回答：** 写寄存器常见为 `S + addr(W) + reg + data + P`；读寄存器常见为 `S + addr(W) + reg + Sr + addr(R) + data + NACK + P`。

**底层原理：** 很多 I2C 器件把第一字节数据解释为内部寄存器地址。读操作需要先告诉目标寄存器地址，再切换方向读取目标返回的数据。

**实际应用：** 调传感器时如果只发读地址不先写寄存器地址，读到的可能是上一次地址指针位置的数据；多字节读取还要确认器件是否支持地址自增。

### Q12：I2C ACK 和 NACK 分别意味着什么？

**回答：** ACK 表示接收方在第 9 个时钟周期拉低 SDA，确认收到上一字节；NACK 表示 SDA 保持高，可能是无设备、设备忙、不支持命令、缓冲满或主机读完最后一个字节。

**底层原理：** 发送方在 ACK 周期释放 SDA，接收方决定是否拉低。控制器仍然负责产生第 9 个 SCL 脉冲。

**实际应用：** 地址阶段 NACK 多半查地址、电源、上拉和接线；数据阶段 NACK 要查寄存器地址、写保护、器件忙状态和时序要求。

### Q13：I2C 的速率模式和上拉电阻有什么关系？

**回答：** I2C 速率越高，对上升沿越严格；上拉电阻、总线电容、器件数量和线长共同决定 SDA/SCL 能否在规定时间内拉高。

**底层原理：** I2C 高电平不是主动推挽输出，而是 RC 充电上升。电阻太大或电容太大，上升沿过慢；电阻太小又会增加低电平灌电流。

**实际应用：** 400 kHz 或 1 MHz 下 NACK/误码时，用示波器看上升沿和低电平幅度；长线 I2C 通常不稳，应降低速率或改用差分/专用延长器。

### Q14：I2C 仲裁和时钟拉伸分别解决什么问题？

**回答：** 仲裁解决多个控制器同时发起事务的问题；时钟拉伸允许慢目标设备拉低 SCL 暂停传输。

**底层原理：** 仲裁依赖 wired-AND：发送高却读到低的一方输掉仲裁。时钟拉伸依赖目标设备保持 SCL 低，控制器必须等待总线释放。

**实际应用：** 多主 I2C 很少见但要理解原理；更多场景是某些传感器或 EEPROM 会 clock stretch，控制器驱动要支持并设置合理超时。

### Q15：SPI 通信通常需要几根线？

**回答：** 标准 SPI 通常需要 SCLK、MOSI、MISO、CS 四根信号线，加 GND 作为参考；多个从设备通常共享 SCLK/MOSI/MISO，但每个设备独立 CS。

**底层原理：** SPI 是同步串行总线，主机产生 SCLK，并通过 CS 选择一个目标。每个时钟周期可以同时在 MOSI 发一位、在 MISO 收一位。

**实际应用：** MCU 接一片 SPI Flash 需要 SCLK/MOSI/MISO/CS；接屏幕时可能只写不读，可以不用 MISO；多个器件共总线时要保证非选中设备 MISO 高阻。

### Q16：SPI 的一帧或一次事务如何定义？

**回答：** SPI 基础协议没有统一帧头，通常以 CS 有效到 CS 释放作为事务边界，里面按设备协议发送 command、address、dummy、data 等字段。

**底层原理：** SPI 只定义移位和采样机制，不定义地址、ACK、CRC 或寄存器语义。上层设备协议决定每个 bit/byte 的含义。

**实际应用：** SPI Flash 读 ID 常见是 `0x9F` 命令后连续读返回字节；屏幕控制器常见是命令/数据 GPIO 加 SPI 字节流；高速 ADC 可能固定每 16/24 个时钟吐一次采样。

### Q17：SPI 的 CPOL 和 CPHA 怎么理解？

**回答：** CPOL 决定空闲时钟电平，CPHA 决定在第几个边沿采样。两者组合成 SPI mode 0、1、2、3。

**底层原理：** 接收方必须在数据稳定的边沿采样。如果 CPOL/CPHA 配错，采样会落在数据切换附近，表现为 bit 错位、固定偏移或偶发错误。

**实际应用：** 不要只找数据手册里的“mode 0/3”，还要看时序图：CS 拉低后第一个有效边沿是什么，数据在上升沿还是下降沿前稳定，CS 释放前要保持多久。

### Q18：SPI 为什么常见 dummy cycle？

**回答：** dummy cycle 是主机继续提供时钟但不关心发送数据，用来等待目标设备准备返回数据或完成内部寻址。

**底层原理：** SPI 读数据也必须由主机提供 SCLK。目标设备收到命令/地址后，需要若干时钟延迟才能把数据放到 MISO。

**实际应用：** SPI Flash fast read、QSPI NOR、部分 ADC 和显示控制器都可能要求 dummy cycle。少配 dummy 会读到错位数据，多配则吞吐下降或读偏。

### Q19：SPI 传输速率能不能只看控制器最大频率？

**回答：** 不能。实际 SPI 速率还受目标器件最大 SCLK、PCB 走线、负载、CS 时序、驱动能力、DMA/FIFO 和软件调度影响。

**底层原理：** SPI 没有 ACK，时钟过快时目标可能来不及采样或输出稳定数据，主机仍然会“看起来完成传输”，但数据已经错误。

**实际应用：** 调屏幕花屏、Flash CRC 错、ADC 抖动时，先降低 SCLK 验证；再检查 mode、线长、串阻、CS hold/setup、DMA 缓冲和 cache 一致性。

### Q20：SPI 的 3-wire、dual、quad 和 octal 是什么？

**回答：** 3-wire 常把输入输出合并成一根半双工数据线；dual/quad/octal 则用 2/4/8 根数据线并行传输，提高吞吐。

**底层原理：** 标准 SPI 每个 SCLK 每方向 1 bit，多线 SPI 在数据阶段每个 SCLK 传多 bit，但命令、地址和 dummy 阶段的线宽由设备协议指定。

**实际应用：** 普通传感器多用 4-wire SPI；QSPI NOR Flash 用 quad 模式提升 XIP 或读取速度；切换线宽前要按数据手册写配置寄存器并确认 dummy 周期。

### Q21：CAN 物理连接和 UART/SPI/I2C 有什么本质不同？

**回答：** CAN 是差分多节点总线，线上是 CAN_H/CAN_L，经 CAN 收发器连接；MCU 内部 CAN 控制器通常通过 CAN_TX/CAN_RX 接收发器，而不是直接接总线。

**底层原理：** 差分信号提升抗干扰能力，显性/隐性电平支持多节点仲裁。总线两端通常需要终端电阻以抑制反射。

**实际应用：** CAN 不通时除了看 MCU 引脚复用和波特率，还要查收发器供电、待机脚、CAN_H/CAN_L 是否接反、终端电阻和共地/隔离策略。

### Q22：经典 CAN 标准数据帧包含哪些字段？

**回答：** 标准数据帧包括 SOF、11 位 ID、RTR、IDE、保留位、DLC、0 到 8 字节数据、CRC、ACK、EOF 和帧间隔。

**底层原理：** ID 同时参与仲裁和表达报文语义；DLC 表示数据长度；CRC 检查帧内容；ACK slot 由接收方确认；EOF 和帧间隔用于帧边界。

**实际应用：** 用 CAN 分析仪看到 ID、DLC、DATA 只是工具解码后的视图。排查底层问题时还要关注错误帧、ACK 错、CRC 错和 bus off 状态。

### Q23：CAN 标准帧和扩展帧的差异是什么？

**回答：** 标准帧使用 11 位标识符，扩展帧使用 29 位标识符。扩展帧能表达更多报文空间，但仲裁字段更长，开销更大。

**底层原理：** CAN 的标识符不是传统“目标地址”，而是报文优先级和语义。标识符越小，显性位越早胜出，优先级越高。

**实际应用：** 简单控制网络优先用标准帧，协议更紧凑；复杂车辆/工业协议可能用扩展帧编码源地址、目标地址、功能码或参数组。

### Q24：CAN 仲裁为什么叫非破坏性仲裁？

**回答：** 因为多个节点同时发送时，低优先级节点会在发现自己发送隐性位但总线为显性位后退出，高优先级帧继续发送，不需要重发已经在总线上形成的位。

**底层原理：** CAN 总线的显性位覆盖隐性位，每个发送节点边发边读总线电平。只要双方前缀相同，线上数据不被破坏；第一次不同决定胜者。

**实际应用：** 把制动、保护、急停等关键报文分配更小 ID；把低频诊断和日志分配低优先级 ID，避免抢占实时控制帧。

### Q25：CAN 的错误检测机制有哪些？

**回答：** CAN 通过 bit monitoring、bit stuffing、frame check、ACK check、CRC check 等机制发现错误，并通过错误计数器进入 error active、error passive 或 bus off。

**底层原理：** 发送节点会监测自己发送的位是否和总线一致；连续相同位过多需要填充反相位维持同步；CRC 和格式位用于检查帧完整性；ACK 用于确认至少有一个节点正确接收。

**实际应用：** 现场 CAN 偶发掉线时，记录 TEC/REC、错误类型、bus off 次数、终端电阻、线缆长度和采样点，比只记录“发送失败”更有定位价值。

### Q26：CAN FD 在帧格式上比经典 CAN 多了什么？

**回答：** CAN FD 增加 FDF、BRS、ESI 等字段，数据长度可扩展到 64 字节，并支持仲裁阶段和数据阶段使用不同位率。

**底层原理：** 仲裁阶段仍要兼容多节点竞争，通常保持较低位率；仲裁结束后可在数据阶段切到更高位率。更长数据段需要更强 CRC，CAN FD 根据长度使用不同 CRC。

**实际应用：** 固件升级、诊断数据和传感器批量上报可从 CAN FD 受益；但要确认控制器、收发器、线缆、终端和对端节点都支持 FD。

### Q27：CAN 位时序里的采样点为什么重要？

**回答：** 采样点决定节点在一个 bit time 的哪个位置读取总线电平。采样点不合适会导致长线、传播延迟或晶振误差下误判 bit。

**底层原理：** CAN bit time 由同步段、传播段、相位段和 SJW 组成。节点通过边沿重同步，但补偿能力有限，必须结合总线长度和控制器时钟配置。

**实际应用：** 500 kbit/s 或 1 Mbit/s CAN 不稳定时，除了看终端，也要用工具查看 bitrate、sample point、sjw、tseg1/tseg2，并与网络中所有节点保持一致。

### Q28：同样是“速率”，UART、I2C、SPI、CAN 的含义有什么区别？

**回答：** UART 波特率是异步串行 bit 速率；I2C 速率主要是 SCL 频率；SPI 速率是主机 SCLK；CAN 速率是经过位时序定义的总线 bit rate，CAN FD 还区分仲裁位率和数据位率。

**底层原理：** 不同协议的帧开销、握手机制和电气约束不同。相同 1 Mbit/s 下，应用有效吞吐可能差异很大。

**实际应用：** 估算性能时要按协议字段计算：UART 扣起止/校验位，I2C 扣地址和 ACK，SPI 扣命令/地址/dummy/CS 间隔，CAN 扣仲裁、控制、CRC、ACK、EOF、位填充和总线负载余量。

### Q29：逻辑分析仪如何验证 UART/I2C/SPI/CAN 配置？

**回答：** UART 看波特率和帧格式；I2C 看 START、地址、R/W、ACK/NACK；SPI 看 CS、SCLK、MOSI/MISO 和 mode；CAN 更推荐 CAN 分析仪或示波器/CAN 解码器看 ID、错误帧和 ACK。

**底层原理：** 协议解码器本质上按配置把边沿和电平切成 bit，再按帧格式解释字段。配置错了，解码器也会给出“看似合理但错误”的结果。

**实际应用：** UART 乱码时把解码器设成 8N1/115200 验证；I2C NACK 看是地址阶段还是数据阶段；SPI 错位切换 mode 0/1/2/3 对比；CAN bus off 用分析仪看错误计数和总线负载。

### Q30：如何根据协议数据格式设计驱动接口？

**回答：** 驱动接口要暴露协议真正需要的配置项：UART 暴露 baud/data/parity/stop/flow；I2C 暴露地址、读写方向和 repeated start；SPI 暴露 mode、bits_per_word、max_speed、CS 语义；CAN 暴露 bitrate、sample point、filter、ID、DLC 和 FD 选项。

**底层原理：** 好接口不是简单 `send(buf)`，而是把总线层不可省略的时序、边界和错误状态建模出来，同时把设备私有协议留在上层 driver。

**实际应用：** 写传感器驱动时，I2C/SPI 传输函数应支持组合事务和超时；CAN 驱动应上报 bus off、error passive、仲裁失败和硬件过滤命中情况。

## 工程细节

**调试顺序建议：**

1. 先查物理层：供电、地、线序、电平、终端、上拉、收发器使能。
2. 再查位时序：UART baud，I2C SCL，SPI mode/SCLK，CAN bitrate/sample point。
3. 再查帧字段：地址、R/W、ACK、DLC、CRC、dummy、CS hold/setup。
4. 最后查软件层：FIFO/DMA、超时、状态机、任务优先级、cache、错误恢复。

**协议选择建议：**

| 需求 | 优先考虑 | 理由 |
| --- | --- | --- |
| 简单点对点、调试日志、模组 AT | UART | 硬件简单、软件成本低、全双工方便 |
| 板内低速多器件配置 | I2C | 两根线挂多器件，有地址和 ACK |
| 板内高速外设、Flash、屏幕、ADC | SPI | 全双工/高速/低协议开销，但线多且缺少统一错误检测 |
| 多节点控制、抗干扰、可靠仲裁 | CAN/CAN FD | 差分物理层、硬件仲裁、CRC 和错误状态 |

**波形定位关键字：**

- UART：start bit、bit time、8N1/8E1、frame error、parity error、overrun、break。
- I2C：S、Sr、P、address、R/W、ACK/NACK、clock stretching、arbitration lost。
- SPI：CPOL、CPHA、CS active、MSB/LSB、bits per word、dummy cycle、MISO high-Z。
- CAN：SOF、ID、RTR、IDE、DLC、CRC、ACK、EOF、error frame、TEC/REC、bus off。

## 体系讲义

总线协议可以按四层理解：物理线和电气、位时序、帧字段、设备语义。UART 主要靠双方预先约定参数；I2C 把地址和 ACK 放进总线协议；SPI 把很多语义交给器件私有协议；CAN 则把仲裁、错误检测和错误隔离做进控制器硬件。面试时不要只背“几根线”，要把线、位、帧、错误和驱动配置对应起来。

## 项目表达

项目里可以准备四类案例：UART 大流量日志丢包，用 DMA idle 和 ring buffer 解决；I2C 传感器地址阶段 NACK，通过上拉和电源时序定位；SPI Flash 读数据错位，通过 CPHA 和 dummy cycle 修复；CAN 网络偶发 bus off，通过终端、采样点和错误计数器定位。每个案例都要讲清楚“抓到了什么波形、哪个字段异常、改了哪个配置、最终指标如何改善”。

## 参考资料

- [Espressif ESP-IDF: UART](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/peripherals/uart.html)
- [NXP UM10204: I2C-bus specification and user manual](https://www.nxp.com/docs/en/user-guide/UM10204.pdf)
- [Linux kernel docs: Overview of Linux kernel SPI support](https://docs.kernel.org/spi/spi-summary.html)
- [Linux kernel docs: SocketCAN](https://docs.kernel.org/networking/can.html)
- [Linux kernel docs: Serial RS485](https://docs.kernel.org/driver-api/serial/serial-rs485.html)
- [Zephyr docs: CAN controller](https://docs.zephyrproject.org/latest/hardware/peripherals/can/controller.html)

## 复习任务

- [ ] 用手画出 UART 8N1、I2C 读寄存器、SPI Flash read、经典 CAN 标准帧。
- [ ] 找一个真实波形，标出每个字段和错误判断依据。
- [ ] 准备一个“协议参数配错导致通信异常”的项目案例。
