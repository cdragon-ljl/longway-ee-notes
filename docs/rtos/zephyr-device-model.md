# Zephyr 设备模型

<!-- kb:topic -->

## 面试卡片

**一句话回答：** Zephyr 用设备树描述硬件，用 Kconfig 控制功能裁剪，用 device model 把驱动实例、初始化顺序和 API 统一起来。它比传统裸机 HAL 更强调声明式硬件描述和可移植驱动架构。

**典型问题：**

- Zephyr 设备树和 Linux 设备树有什么相似点？
- `DEVICE_DT_DEFINE` 这类宏解决什么问题？
- Kconfig 和 devicetree 分别管什么？

**追问入口：**

- init level。
- driver API struct。
- binding yaml。

**易错点：**

- 把 Kconfig 当硬件描述。
- 不理解编译期生成设备实例。

## 面试问题与解答

### Q1：Zephyr devicetree 描述什么？

**回答：** 它描述板级硬件实例和资源，如 compatible、reg、interrupts、gpios、clocks 和 pinctrl。

**底层原理：** Zephyr 在构建期把 devicetree 转成 C 宏和设备实例输入。

**实际应用：** 换板时优先改 dts/overlay，而不是改驱动 C 代码里的引脚和地址。

### Q2：Kconfig 和 devicetree 分别管什么？

**回答：** Kconfig 管软件功能和编译裁剪，devicetree 管硬件资源和设备实例。

**底层原理：** 一个回答“要不要编译这个功能”，一个回答“板上硬件长什么样”。

**实际应用：** 驱动不生效时同时查 `.config` 是否启用和 DTS 节点是否 okay。

### Q3：binding yaml 有什么作用？

**回答：** binding 定义 compatible 对应节点需要哪些属性、类型和约束。

**底层原理：** 构建系统通过 binding 校验 devicetree 并生成可用宏。

**实际应用：** 新增传感器驱动时要写 binding，避免 DTS 属性随意命名造成不可移植。

### Q4：`DEVICE_DT_DEFINE` 做了什么？

**回答：** 它基于 devicetree 节点定义 Zephyr device 对象、初始化函数、配置、数据、优先级和 API。

**底层原理：** Zephyr 设备模型在构建期实例化设备，启动时按 init level 调用初始化。

**实际应用：** 驱动多实例时用 `DT_INST_FOREACH_STATUS_OKAY` 为每个 okay 节点生成实例。

### Q5：`device_is_ready` 失败怎么查？

**回答：** 查节点 status、compatible、Kconfig、依赖设备、init level、返回错误码和启动日志。

**底层原理：** 设备 ready 取决于自身 init 成功以及依赖资源是否可用。

**实际应用：** I2C 传感器不 ready 时先看 I2C controller 是否 ready，再看地址和供电 GPIO。

### Q6：init level 和 priority 如何选择？

**回答：** 底层时钟、pinctrl 和 bus 控制器要早于依赖它们的设备，priority 用于同 level 排序。

**底层原理：** Zephyr 按 PRE_KERNEL、POST_KERNEL、APPLICATION 等阶段初始化设备。

**实际应用：** 传感器应晚于 I2C/SPI 控制器，应用线程启动前关键设备应 ready。

### Q7：driver API struct 有什么价值？

**回答：** 它定义同类设备的操作表，让应用通过统一接口访问不同硬件实现。

**底层原理：** 设备对象持有 API 指针，调用者不依赖具体驱动函数名。

**实际应用：** GPIO、sensor、UART 等子系统都通过统一 API 降低平台差异。

### Q8：Zephyr 和传统 HAL 最大差异是什么？

**回答：** Zephyr 更强调声明式硬件描述、构建期实例化、统一子系统 API 和多板复用。

**底层原理：** 传统 HAL 往往由用户手写初始化和全局句柄，Zephyr 把许多关系交给构建系统。

**实际应用：** 迁移时要把 pin、clock、bus、设备地址从 C 初始化代码迁到 DTS/Kconfig。

### Q9：overlay 文件用于什么？

**回答：** overlay 用于在不改基础板级 DTS 的情况下覆盖或新增节点配置。

**底层原理：** 构建系统会把 board dts 和 overlay 合并生成最终 devicetree。

**实际应用：** 项目变体、外接模块、样机临时引脚调整可用 overlay 管理。

### Q10：chosen、alias、label 有什么区别？

**回答：** chosen 表示系统选择的特殊设备，alias 提供稳定别名，label/节点名用于识别和兼容旧接口。

**底层原理：** 它们都是 devicetree 中为代码引用设备提供路径或语义的方式。

**实际应用：** 控制台串口常在 chosen 中指定，LED/button 常用 alias 简化示例代码。

### Q11：pinctrl 在 Zephyr 中解决什么？

**回答：** pinctrl 描述引脚复用、电气属性和不同电源状态下的引脚配置。

**底层原理：** SoC 引脚往往支持多个功能，驱动初始化时需要应用对应状态。

**实际应用：** 低功耗模式要配置 sleep pinctrl，避免漏电或唤醒失败。

### Q12：Zephyr 中线程调度和设备模型有什么关联？

**回答：** 设备初始化发生在线程业务运行前或特定阶段，线程使用设备前必须确认 ready。

**底层原理：** 驱动 init 可能创建同步对象、中断和工作队列，调度器启动后业务线程才消费设备。

**实际应用：** 应用线程启动时先检查所有关键设备，失败进入降级或错误状态。

### Q13：workqueue 在驱动里有什么用途？

**回答：** workqueue 用于把不能在 ISR 中完成的耗时或可睡眠处理延后到线程上下文。

**底层原理：** Zephyr ISR 限制类似其他 RTOS，复杂处理应下半部化。

**实际应用：** GPIO 中断只提交 work，work 中读取 I2C 传感器，避免 ISR 中访问阻塞总线。

### Q14：Zephyr logging 怎么用于驱动调试？

**回答：** 使用模块化日志级别输出初始化、错误码和关键状态，按构建配置裁剪。

**底层原理：** Zephyr logging 子系统支持 deferred/immediate 模式，影响时序和上下文。

**实际应用：** 驱动 probe 失败时打开对应模块 DEBUG，比盲目加 printk 更可控。

### Q15：电源管理对 Zephyr 驱动有什么要求？

**回答：** 驱动要支持 suspend/resume 或 runtime PM，保存状态并处理依赖设备电源。

**底层原理：** 设备 PM 会在系统或运行时低功耗切换中调用驱动回调。

**实际应用：** 传感器、UART、SPI flash 在低功耗唤醒后要恢复配置并清 pending 中断。

### Q16：如何调试 devicetree 宏生成问题？

**回答：** 查看 build 目录中的 generated headers、zephyr.dts 和构建错误，确认节点路径和属性名。

**底层原理：** DTS 经过预处理、合并和 binding 校验后才生成 C 宏。

**实际应用：** 宏不存在通常是节点 disabled、compatible 未匹配 binding、属性名写错或实例号理解错。

### Q17：Zephyr 的多板支持如何组织？

**回答：** 用 board、shield、overlay、Kconfig fragment 和 west build 参数组合管理硬件差异。

**底层原理：** 平台差异应尽量进入描述文件，驱动和应用保持通用。

**实际应用：** 同一产品多硬件版本可用不同 overlay 和配置片段构建。

### Q18：Zephyr 驱动如何做多实例数据隔离？

**回答：** 每个实例有独立 config 和 data，config 放常量资源，data 放运行状态。

**底层原理：** 构建期宏为每个 okay 节点展开一份设备定义。

**实际应用：** 两个同型号 I2C 传感器地址不同、GPIO 不同，但共享同一驱动代码。

### Q19：从裸机迁移到 Zephyr 的风险是什么？

**回答：** 风险在构建系统、DTS/Kconfig 学习成本、初始化顺序、设备 API 适配和调试路径变化。

**底层原理：** Zephyr 把大量逻辑前移到构建期，错误不再只出现在运行时。

**实际应用：** 迁移策略是先跑通 board/console，再迁移一个外设，建立 overlay、日志和测试模板。

### Q20：面试如何讲 Zephyr 能力？

**回答：** 要讲 devicetree、Kconfig、device model、init level、driver API 和实际迁移/调试案例。

**底层原理：** Zephyr 考察的是 RTOS + 构建系统 + 驱动架构整体理解。

**实际应用：** 准备一个设备不 ready、DTS 属性错误或裸机驱动迁移案例，说明你如何从生成文件定位。

## 工程细节

Zephyr 常见链路：

```text
DTS node -> binding -> generated macros -> driver instance -> device API
```

调试时查看 build 目录中的 generated headers，有助于确认设备树宏是否生成。

## 体系讲义

Zephyr 适合多平台、多板级复用。它把配置、硬件描述和驱动实例化前移到构建期，减少运行时探测。

## 项目表达

可以讲“从裸机 HAL 迁移到 Zephyr 驱动模型”的取舍：可移植性提升，但学习成本和构建系统复杂度也增加。

## 参考资料

- [Zephyr: Device Driver Model](https://docs.zephyrproject.org/latest/kernel/drivers/index.html)
- [Zephyr: Scheduling](https://docs.zephyrproject.org/latest/kernel/services/scheduling/index.html)

## 复习任务

- [ ] 分清 DTS、binding、Kconfig 的职责。
- [ ] 能解释 Zephyr 设备初始化顺序。
- [ ] 准备一个设备树配置错误定位例子。
