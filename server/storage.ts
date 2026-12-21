export type Param = string | number | null
export type Statement = [string, ...Param[]]
export interface Store {
  query<T>(sql: string, ...args: Param[]): Promise<T[]>
  batch(steps: Statement[]): Promise<void>
}
