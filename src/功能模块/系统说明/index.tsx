import React from 'react'
import 当前版本 from './当前版本'
import { use心法数据 } from '@/心法模块/心法上下文'
import styles from './index.module.less'
import './index.css'

function 顶部说明() {
  const { 模块负责人, 数据提供, 测试 } = use心法数据()
  return (
    <>
      <h1 className={'title-tip'}>
        <span className={styles.label}>模块支持：{模块负责人 || '-'}；</span>
        <span>数据：{数据提供}</span>
        {测试 && <span>；测试：{测试}</span>}
      </h1>
      <当前版本 />
    </>
  )
}

export default 顶部说明
