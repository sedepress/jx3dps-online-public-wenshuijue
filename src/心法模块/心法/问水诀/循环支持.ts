import data from './standard-data.json'
export const 支持橙武循环 = (名称: string): boolean =>
  data.profiles.some((x) => x.name === 名称 && x.orange)
