# OTA 升级与 Bootloader

<!-- kb:topic -->

## 面试卡片

**一句话回答：** MCU OTA 的核心不是“把新固件下载下来”，而是建立一条不会执行非法固件、断电可恢复、失败可回滚、版本可追踪、密钥可保护的升级链路。Bootloader 负责最小可信启动、镜像验证、分区切换和回滚，应用负责下载、校验、写入 staging 区并请求升级。

**典型问题：**

- Bootloader 应该做哪些事，不应该做哪些事？
- A/B 分区、swap、overwrite、direct-xip 有什么取舍？
- secure boot、签名校验、hash 校验、CRC 校验分别解决什么问题？
- 固件传输中如何支持断点续传、分片校验和防重放？
- OTA 过程中断电、下载失败、新固件启动失败，如何避免变砖？

**追问入口：**

- 启动链：ROM boot -> bootloader -> application。
- 镜像格式：header、payload、TLV/trailer、version、security counter。
- 安全：root of trust、公钥、私钥、签名、hash、anti-rollback、debug lock。
- 可靠性：双分区、状态标志、确认启动、回滚、恢复模式。
- 量产：密钥管理、灰度发布、升级统计、失败日志、现场救援。

**易错点：**

- 只做 CRC，不做签名，把完整性误认为真实性。
- 下载完直接覆盖正在运行的固件，断电后没有可启动镜像。
- Bootloader 里塞太多网络协议和业务逻辑，导致可信代码膨胀。
- 没有新固件自确认机制，坏版本启动后无法自动回滚。
- 使用公开测试私钥或把生产私钥放进固件仓库。

## 架构速查

```text
              release server
                   |
            manifest + firmware
                   |
             TLS / BLE / UART / CAN
                   |
+------------------v------------------+
| application updater                 |
| - check version / policy            |
| - download chunks                   |
| - write secondary/staging slot      |
| - request test upgrade              |
+------------------+------------------+
                   |
             reboot / reset
                   |
+------------------v------------------+
| immutable or protected bootloader   |
| - verify image hash/signature       |
| - enforce anti-rollback             |
| - swap/copy/select slot             |
| - boot candidate or rollback        |
+------------------+------------------+
                   |
             application confirms
```

## 常见分区布局

| 布局 | 典型分区 | 优点 | 风险/代价 | 适用场景 |
| --- | --- | --- | --- | --- |
| 单分区覆盖 | bootloader + app | flash 占用小 | 断电或坏包容易变砖 | 仅适合有外部救援手段的低风险设备 |
| A/B 双槽 | bootloader + primary + secondary | 可回滚、失败不影响旧版本 | flash 至少接近 2 倍 app 空间 | IoT、工业、车载控制器 |
| A/B + scratch | bootloader + primary + secondary + scratch | 可做可靠 swap | scratch 尺寸影响擦写寿命和升级时间 | MCUboot 经典 swap 场景 |
| direct-xip | bootloader + slot A + slot B | 不复制镜像，启动快 | 两个镜像都要能在各自地址运行 | 支持双地址链接或位置无关的设备 |
| 外部 staging | bootloader + internal app + external flash | 内部 flash 小也能 OTA | 外部 flash 可靠性和加密要求更高 | 带 SPI NOR/PSRAM 的产品 |

## 升级状态机

```text
idle
  -> downloading
  -> downloaded
  -> verified_by_app
  -> pending_test
  -> bootloader_verify
  -> boot_new_image
  -> self_test
  -> confirmed

任何阶段失败都要回到 old image 或 recovery mode。
```

## 面试问题与解答

### Q1：MCU OTA 的完整链路包含哪些阶段？

**回答：** 通常包括版本检测、manifest 获取、固件分片下载、写入 staging 分区、应用侧初校验、设置升级标志、重启进入 bootloader、bootloader 验签和分区切换、新固件自测试、确认或回滚。

**底层原理：** OTA 横跨云端发布、传输协议、flash 写入、启动链和运行时健康检查。任一环节只要没有状态记录和恢复策略，都可能造成设备不可用。

**实际应用：** 量产设备应记录每次升级的 old version、target version、下载进度、校验结果、boot reason、自测试结果和回滚原因，现场才能定位失败。

### Q2：Bootloader 在 OTA 中的职责是什么？

**回答：** Bootloader 应负责最小可信启动、镜像格式解析、完整性/签名验证、版本和防回滚检查、分区选择、swap/copy、跳转应用、失败回滚和恢复入口。

**底层原理：** Bootloader 是应用之前执行的代码，必须比应用更小、更稳定、更可信。它不能依赖未验证应用，也不能把复杂业务逻辑放进可信计算基。

**实际应用：** Bootloader 可以验证 MCUboot 格式镜像并按 trailer 标志执行 test swap；应用只负责下载和设置 pending，不直接决定最终启动哪个镜像。

### Q3：Bootloader 不应该做什么？

**回答：** 不应承担复杂 UI、云端业务、长连接、完整协议栈、文件系统策略和产品业务判断，除非产品确实需要 recovery downloader。

**底层原理：** Bootloader 越复杂，攻击面越大，升级 Bootloader 自身越危险，测试成本也越高。可信代码应尽量少。

**实际应用：** 常规 OTA 让应用下载固件，Bootloader 只做离线验证和切换；只有应用完全损坏时，才进入串口、USB、BLE 或 CAN recovery 模式。

### Q4：为什么不建议单分区覆盖升级？

**回答：** 因为升级时会擦除或覆盖当前唯一可启动固件，断电、坏包、写失败或校验失败都可能让设备没有可运行应用。

**底层原理：** flash 擦除以 sector 为单位，写入只能把 bit 从 1 写成 0，失败后无法自动恢复旧内容。没有备份镜像就没有回滚基础。

**实际应用：** 只有带 ROM DFU、稳定外部烧录接口、现场可维护的设备才考虑单分区覆盖；远程设备应优先 A/B 或 staging 方案。

### Q5：A/B 双分区如何避免变砖？

**回答：** A/B 保留一个当前可启动镜像，同时把新镜像写到另一个 slot。Bootloader 先试运行新镜像，若新镜像不确认成功，则自动回滚旧镜像。

**底层原理：** 防变砖的关键是“始终至少有一个已知可启动镜像”。升级过程中的状态标志要按断电安全顺序写入 flash。

**实际应用：** 新版本启动后完成外设初始化、配置迁移、联网心跳和关键任务自测，再调用 confirm API；若 watchdog 复位或未确认，Bootloader 下次回滚。

### Q6：primary slot、secondary slot、scratch 分别是什么？

**回答：** primary slot 是当前运行或目标运行分区，secondary slot 是新固件 staging 分区，scratch 是 swap 时临时搬移 sector 的缓冲区。

**底层原理：** MCUboot 常见模型中应用通常从 primary 固定地址运行。若要运行 secondary 中的新镜像，需要把它 swap 或 copy 到 primary，scratch 用于保证 sector 交换可恢复。

**实际应用：** 设计 flash map 时要预留 bootloader、primary、secondary、scratch、settings/NVS 和日志区域，并计算最大 app 尺寸和 trailer 开销。

### Q7：swap、overwrite、direct-xip 有什么区别？

**回答：** swap 是在 primary 和 secondary 间交换镜像，支持回滚；overwrite 是用新镜像覆盖旧镜像，空间简单但回滚弱；direct-xip 是直接从两个 slot 中选择一个执行。

**底层原理：** swap 需要状态标志和搬移算法保证断电恢复；overwrite 少一次备份能力；direct-xip 要求镜像能在各自地址运行或使用位置无关设计。

**实际应用：** 资源足够且要求可靠时选 swap/A-B；flash 极紧张但有恢复通道时选 overwrite；支持双 bank 或 XIP 地址映射的 MCU 可考虑 direct-xip。

### Q8：secure boot 和 OTA 签名校验有什么关系？

**回答：** secure boot 保证启动链只执行被信任密钥授权的代码；OTA 签名校验保证下载的新固件来自可信发布方。二者应该形成同一条信任链。

**底层原理：** secure boot 的根通常在 ROM、eFuse、OTP 或受保护 flash 中，保存公钥 hash 或根证书。Bootloader 用该信任根验证下一阶段代码。

**实际应用：** ESP32 Secure Boot v2、MCUboot 签名镜像、TF-M/MCUboot BL2 都是类似思路：私钥离线签名，设备端只保存验证材料。

### Q9：hash、CRC、签名分别解决什么问题？

**回答：** CRC 主要发现传输或存储随机错误；hash 检测内容是否被修改；数字签名同时证明内容完整且由私钥持有者授权。

**底层原理：** CRC 不是抗攻击算法，攻击者可重新计算。hash 没有身份绑定，攻击者也可替换 hash。签名用私钥生成、公钥验证，可防止未授权固件通过。

**实际应用：** 分片传输可用 CRC32 快速发现坏包，整包用 SHA-256 做摘要，最终由 ECDSA/RSA/Ed25519 签名决定能否启动。

### Q10：固件 manifest 应包含哪些字段？

**回答：** 应包含设备型号、硬件版本、固件版本、构建号、镜像大小、hash、签名、最低允许版本、依赖版本、下载 URL、发布时间和发布通道。

**底层原理：** Manifest 是升级策略和镜像内容之间的契约。没有 manifest，设备难以判断固件是否适配、是否完整、是否允许降级。

**实际应用：** 一个多硬件版本产品要用 board_id/hw_rev 过滤固件；灰度发布要用 channel、cohort 或 rollout percentage 控制触达范围。

### Q11：为什么需要防回滚 anti-rollback？

**回答：** 因为旧版本即使签名合法，也可能包含已知漏洞。防回滚阻止攻击者把设备降级到有漏洞的旧固件。

**底层原理：** 防回滚通常使用单调递增 security counter，存放在 OTP/eFuse、安全存储或受保护 flash。Bootloader 拒绝 counter 低于当前值的镜像。

**实际应用：** 生产发布时版本号可以是 1.2.3，但安全计数器要按安全策略递增。回滚策略要区分“普通版本回退”和“安全版本不可降级”。

### Q12：如何设计固件版本号？

**回答：** 建议区分语义版本、构建号、协议版本、配置版本和 security counter。不要只用一个字符串承载所有含义。

**底层原理：** 版本号服务于兼容性判断、升级策略、日志追踪和安全回滚。不同目的需要不同字段。

**实际应用：** `1.4.2+1035` 用于展示和追踪，`config_schema=7` 用于配置迁移，`security_counter=12` 用于 bootloader 防回滚。

### Q13：OTA 下载协议如何选？

**回答：** 取决于连接方式和设备资源：Wi-Fi/以太网常用 HTTPS/MQTT/CoAP，BLE 可用 SMP/自定义 GATT，蜂窝可用 HTTPS/MQTT，串口/CAN 可用自定义分片协议或 MCUmgr。

**底层原理：** OTA 传输需要分片、重传、断点续传、流控、超时和完整性校验。不同链路的 MTU、丢包率、延迟和功耗差异很大。

**实际应用：** BLE OTA 要按 MTU 分块并控制窗口；CAN OTA 要考虑帧长和总线负载；蜂窝 OTA 要支持断点续传和省流量策略。

### Q14：固件分片传输应该包含哪些字段？

**回答：** 至少包含镜像 ID、offset、chunk length、payload、chunk CRC/hash、总长度或结束标志、序号和错误码。

**底层原理：** 分片传输必须解决乱序、重复、丢包、断点续传和写入对齐问题。offset 比简单序号更适合恢复和随机重传。

**实际应用：** 设备端可查询已写入 offset，服务端从该 offset 继续下发。每写一段 flash 后更新进度元数据，但不能过于频繁以免磨损。

### Q15：下载过程中如何避免 flash 写坏？

**回答：** 写入前检查目标分区、offset、长度和擦除状态；按 sector 擦除、按最小写粒度写入；写后读回或分片校验；失败时标记 staging 无效。

**底层原理：** flash 擦写有对齐、次数、掉电和写保护约束。错误 offset 可能覆盖 bootloader、配置区或当前运行镜像。

**实际应用：** OTA 写接口必须做边界检查：`offset + len <= slot_size - trailer_size`。量产版最好启用 MPU/flash write protection 保护 bootloader 区。

### Q16：OTA 过程中断电如何恢复？

**回答：** 应让每个阶段都有可恢复状态：下载未完成则继续或重下，staging 未验证则丢弃，新镜像 test 未确认则回滚，swap 中断则由 bootloader 继续或恢复。

**底层原理：** 断电安全依赖状态机和 flash 元数据写入顺序。标志位要能表达“未开始、进行中、完成、确认、失败”，并避免一个 bit 状态模糊。

**实际应用：** 压测时在下载、擦除、写入、设置 pending、swap、首次启动、自确认前后随机断电，确认设备始终能启动旧版或新版。

### Q17：新固件启动后为什么要 self-confirm？

**回答：** 因为 bootloader 只能验证镜像合法，不能证明应用能正常联网、读配置、驱动外设和执行业务。self-confirm 用来告诉 bootloader 新版本健康。

**底层原理：** OTA 的安全性和可用性不同。签名通过只说明镜像可信，运行健康需要应用层自测。

**实际应用：** 新固件启动后应完成关键外设 init、配置迁移、看门狗喂养、云端连接或本地功能自测，再写 confirmed 标志。

### Q18：如何设计回滚条件？

**回答：** 回滚条件应包括未确认启动、启动次数超限、看门狗连续复位、关键自测失败、配置迁移失败、核心服务无法运行和人工撤回。

**底层原理：** 回滚是故障隔离机制，不是万能恢复。必须定义清楚哪些失败说明新固件不可用，哪些失败只是暂时网络问题。

**实际应用：** 设备可以允许新固件尝试启动 2 到 3 次；如果每次都在同一阶段复位，记录失败码并回滚旧版本。

### Q19：如何避免 Bootloader 自身升级导致变砖？

**回答：** 能不升级 Bootloader 就不升级；必须升级时要使用 ROM 级 recovery、双 bootloader、分阶段验证、硬件写保护和严格灰度。

**底层原理：** Bootloader 是恢复应用的最后防线。一旦 Bootloader 损坏，普通 OTA 链路就失效。

**实际应用：** 量产产品常把 Bootloader 区写保护，应用 OTA 只更新 app；若必须更新 Bootloader，先升级支持新格式的 app，再升级 bootloader，并保留工厂恢复接口。

### Q20：密钥如何管理才安全？

**回答：** 私钥必须离线或放在受控签名系统/HSM 中，不能进入固件仓库、CI 明文日志或开发板；设备端只保存公钥或公钥 hash。

**底层原理：** 签名体系的安全性取决于私钥保密。私钥泄露后，攻击者可签出合法恶意固件。

**实际应用：** 开发环境用 dev key，生产发布用 prod key；Bootloader 编译进生产公钥；CI 只能调用签名服务，不直接读取私钥文件。

### Q21：如何做密钥轮换？

**回答：** 预留多公钥或 key hash，支持新旧密钥并存一段时间；用旧密钥签发包含新公钥信任信息的过渡版本，再逐步撤销旧密钥。

**底层原理：** 已出厂设备只能信任 Bootloader 内已有的根。如果没有预留轮换机制，生产密钥泄露后很难远程修复。

**实际应用：** Bootloader 支持 key slot 0/1；版本 N 同时信任旧新密钥；版本 N+1 更新防回滚计数并停止接受旧密钥。

### Q22：固件加密和签名有什么区别？

**回答：** 签名保证固件真实性和完整性，加密保证固件机密性。签名几乎是安全 OTA 必需，加密则取决于是否担心固件被窃取。

**底层原理：** 加密不能替代签名。攻击者可能不知道明文，但仍可替换密文或重放旧密文，所以仍需认证和版本检查。

**实际应用：** 外部 SPI Flash 存放 secondary slot 时，可使用镜像加密防止离线读取算法；Bootloader 验签通过后再解密或边搬移边解密。

### Q23：TLS 已经保护下载了，为什么还要固件签名？

**回答：** TLS 保护传输通道，固件签名保护固件对象本身。下载经过代理、缓存、离线介质或本地文件时，签名仍能证明固件可信。

**底层原理：** 通道安全和对象安全是两层。TLS 终止后，固件文件仍可能被存储、搬运或替换；签名随镜像一起被验证。

**实际应用：** OTA 可同时使用 HTTPS 下载和 bootloader 签名验证。即使服务器配置错误或文件被替换，未签名固件也不能启动。

### Q24：如何设计 recovery 模式？

**回答：** Recovery 模式应提供最小下载和救援能力，例如串口、USB DFU、BLE SMP、CAN bootloader 或按键触发恢复，同时仍要验证镜像签名。

**底层原理：** Recovery 是主应用不可用时的后备通道。它越复杂越危险，越简单越可靠。

**实际应用：** 设备连续 N 次启动失败后进入 recovery；现场工程师通过 UART/USB 下发签名固件；Bootloader 验证通过后写入 primary 或 secondary。

### Q25：如何保护 Bootloader 和关键元数据不被应用破坏？

**回答：** 使用 flash 写保护、MPU/SAU、TrustZone-M、安全存储、权限隔离和严格的 flash driver 边界检查。

**底层原理：** 如果普通应用可任意擦写 Bootloader、公钥、security counter 或升级标志，攻击者或 bug 就能绕过启动链。

**实际应用：** Cortex-M 可用 MPU 禁止应用写 bootloader 区；支持 TrustZone-M 的 MCU 可把安全存储和验证逻辑放在 secure world。

### Q26：OTA 和看门狗如何配合？

**回答：** 升级下载和 flash 写入期间要合理喂狗，但新固件首次启动自测期间不要过早确认。看门狗复位应参与回滚判断。

**底层原理：** 看门狗用于发现死锁和卡死，但 flash erase 可能耗时较长，若不设计喂狗点会误复位；若无复位计数又无法判断新固件是否坏。

**实际应用：** 擦除大 sector 前提高超时或分段喂狗；新固件连续 watchdog reset 两次后，Bootloader 回滚旧版本并记录原因。

### Q27：配置数据迁移如何避免升级后不可用？

**回答：** 配置迁移要有 schema version、备份、幂等设计和失败回滚策略，不能直接原地破坏旧配置。

**底层原理：** 新固件可能需要新配置格式。如果迁移失败又覆盖旧配置，即使回滚旧固件也可能无法运行。

**实际应用：** 使用双份配置或 journal；新固件首次启动复制旧配置到新区域并校验，通过后再切换 active config。

### Q28：如何处理多镜像升级？

**回答：** 多镜像升级要保证应用、无线协议栈、NPU/协处理器固件、资源文件和配置之间的版本依赖一致，并支持原子切换或依赖检查。

**底层原理：** 单独升级一个镜像可能造成 ABI、协议或共享内存布局不兼容。Bootloader 或应用必须理解依赖关系。

**实际应用：** MCUboot 支持 image dependency TLV；发布包中声明 app 依赖 radio firmware >= 2.1.0，bootloader 或 updater 拒绝不满足依赖的组合。

### Q29：如何做灰度发布和失败止损？

**回答：** 按设备批次、硬件版本、地域、用户组或百分比逐步发布，监控升级成功率、回滚率、在线率、错误码和业务指标，异常时暂停发布。

**底层原理：** OTA 是远程风险放大器。一次坏版本如果全量下发，会同时影响大量设备。

**实际应用：** 先内部设备 1%，再 5%，再 20%，最后全量；如果回滚率超过阈值或关键错误码上升，服务端撤回 manifest。

### Q30：OTA 需要哪些测试用例？

**回答：** 需要覆盖正常升级、断点续传、坏签名、坏 hash、错误版本、空间不足、断电、看门狗复位、自测失败、回滚、重复升级、降级攻击和 recovery。

**底层原理：** OTA 的风险主要在异常路径，正常路径成功不能证明系统可靠。

**实际应用：** 自动化测试台可用继电器随机断电，用脚本注入坏包和网络中断，统计 1000 次升级后设备是否始终可恢复。

### Q31：Bootloader 跳转应用前要做什么？

**回答：** 要关闭或复位不需要的外设、中断和 SysTick，设置向量表地址，设置 MSP/PSP，清 cache 或状态，最后跳转 reset handler。

**底层原理：** Bootloader 和应用运行在同一 MCU 上，硬件状态会继承。如果中断、时钟或向量表未切换，应用可能异常。

**实际应用：** Cortex-M 常见流程是 `__disable_irq()`、设置 `SCB->VTOR`、加载 app 初始 MSP、取 reset vector 并跳转，应用重新初始化系统。

### Q32：如何定位 OTA 后启动 HardFault？

**回答：** 先确认镜像链接地址、向量表、slot 偏移、header size、bootloader 跳转流程、栈地址、签名工具参数和中断状态。

**底层原理：** MCUboot 等方案会在镜像前放 header，应用链接地址和实际执行地址必须一致；VTOR 和 MSP 错误会直接 HardFault。

**实际应用：** 若 app 原本从 `0x08000000` 跑，加入 bootloader 后要链接到 `0x08020000` 或对应 primary slot 起始地址，并确认 imgtool header 参数匹配。

### Q33：如何评估 flash 空间是否够 OTA？

**回答：** 需要计算 bootloader、primary、secondary、scratch/trailer、settings、日志、文件系统和未来增长余量，而不是只看当前 bin 大小。

**底层原理：** 签名 header、TLV、trailer、sector 对齐、swap 状态和配置区都会占空间。升级过程中还需要 staging 空间。

**实际应用：** 若 app 当前 420 KB，slot 不能只给 420 KB；要考虑 512 KB sector 对齐、增长 20%，再留 metadata 和 trailer。

### Q34：OTA 失败日志应该记录什么？

**回答：** 应记录阶段、错误码、old/new version、reset reason、download offset、校验结果、boot attempt、rollback reason、网络错误和 flash 错误。

**底层原理：** 远程设备一旦失败，通常无法接调试器。日志和状态码就是现场可观测性。

**实际应用：** 设备回滚旧版本后应上报 `rollback_reason=app_watchdog`、`candidate_version`、`boot_count` 和最近 reset reason，服务端据此暂停灰度。

### Q35：面试中如何讲一个 OTA 项目？

**回答：** 要按架构、可靠性、安全性、异常测试和量产指标讲，不要只说“实现了远程升级”。

**底层原理：** OTA 是系统工程，体现的是启动链、安全、flash、协议、状态机、测试和运维能力。

**实际应用：** 可以这样表达：我设计了 A/B 分区和签名校验，应用通过 HTTPS 分片下载到 secondary，Bootloader 验签后 test boot，新版本通过联网和外设自测后确认；随机断电 1000 次、坏包和坏签名测试均可恢复。

## 工程细节

**最小可靠 OTA 清单：**

- 分区：bootloader、primary、secondary、settings/metadata，必要时 scratch。
- 镜像：header、version、size、hash、signature、security counter、trailer。
- 安全：生产私钥离线，设备端只放公钥或 hash，启用 secure boot 和 anti-rollback。
- 下载：分片、offset、重试、断点续传、chunk CRC、整包 hash。
- 启动：test boot、自确认、启动次数限制、看门狗复位检测、失败回滚。
- 防护：bootloader 写保护、debug lock、元数据冗余、recovery 模式。
- 观测：升级状态码、失败阶段、回滚原因、版本、reset reason、服务端灰度指标。

**断电安全写入顺序：**

1. 擦除 secondary/staging。
2. 分片写入并校验。
3. 写入完整镜像和 metadata。
4. 应用侧校验 hash/signature 或至少 hash。
5. 设置 pending/test 标志。
6. 重启进入 bootloader。
7. Bootloader 验证并切换。
8. 新应用自测通过后写 confirmed。

**防变砖原则：**

- 永远保留一个已确认可启动镜像。
- 不在应用运行时覆盖当前执行镜像。
- 所有升级标志都要能抵抗断电中断。
- Bootloader 和公钥区域尽量不可被应用改写。
- 新固件不确认就回滚，回滚失败进入 recovery。

## 体系讲义

OTA 升级可以拆成三条线：可靠性线、安全线和运维线。可靠性线解决“断电、坏包、坏版本是否还能启动”；安全线解决“谁有资格发布固件、设备是否会执行被篡改或旧漏洞固件”；运维线解决“如何灰度、观测、撤回和救援”。Bootloader 是可靠性和安全性的交汇点，它必须小而稳，只做启动前必须做的事；应用负责复杂下载和业务策略；服务端负责发布策略和监控。

## 项目表达

如果简历里写 OTA，面试时应准备一个完整闭环：为什么选 A/B 而不是单分区，flash map 怎么算，签名和 hash 怎么做，下载协议如何断点续传，断电测试怎么设计，新版本如何自确认，回滚日志如何上报，生产密钥如何保护。能讲出这些，才像真正做过量产 OTA，而不是只调过一个 demo。

## 参考资料

- [MCUboot: Bootloader design](https://docs.mcuboot.com/design.html)
- [MCUboot: Image tool](https://docs.mcuboot.com/imgtool.html)
- [MCUboot: Encrypted images](https://docs.mcuboot.com/encrypted_images.html)
- [Zephyr: Device Firmware Upgrade](https://docs.zephyrproject.org/latest/services/device_mgmt/dfu.html)
- [Zephyr: Over-the-Air Update](https://docs.zephyrproject.org/latest/services/device_mgmt/ota.html)
- [Zephyr: MCUmgr](https://docs.zephyrproject.org/latest/services/device_mgmt/mcumgr.html)
- [Zephyr: SMP Protocol Specification](https://docs.zephyrproject.org/latest/services/device_mgmt/smp_protocol.html)
- [ESP-IDF: Over The Air Updates](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/system/ota.html)
- [ESP-IDF: Secure Boot v2](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/security/secure-boot-v2.html)

## 复习任务

- [ ] 画出一个 A/B OTA flash map，并计算最大应用尺寸。
- [ ] 写出 OTA 状态机和每个状态的断电恢复策略。
- [ ] 准备一个坏签名、断电、未确认启动导致回滚的测试方案。
