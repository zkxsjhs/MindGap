// 在鸿蒙测试进程注册并执行真实 Hypium 用例。
import { abilityDelegatorRegistry, TestRunner } from '@kit.TestKit'
import { Hypium } from '@ohos/hypium'
import testsuite from '../../../test/List.test'

export default class OpenHarmonyTestRunner implements TestRunner {
  onPrepare(): void { console.info('MindGap Hypium 准备执行') }

  onRun(): void {
    Hypium.hypiumTest(abilityDelegatorRegistry.getAbilityDelegator(),
      abilityDelegatorRegistry.getArguments(), testsuite)
  }
}
