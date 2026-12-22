import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'
const algorithm = 'scrypt-N16384-r8-p5-v1'
const params = { N:16384, r:8, p:5, maxmem:32*1024*1024 }
export type Credential = { username:string; salt:string; password_hash:string; algorithm:string }
export function usernameOf(value:unknown) {
  return typeof value==='string' && /^[a-zA-Z0-9_]{3,24}$/.test(value.trim()) ? value.trim().toLowerCase() : null
}
export function validPassword(value:unknown):value is string {
  return typeof value==='string' && value.length>=12 && value.length<=128 && value.trim().length>=12
}
function derive(password:string,salt:string):Promise<Buffer> {
  return new Promise((resolve,reject)=>scrypt(password,Buffer.from(salt,'hex'),32,params,(err,result)=>err?reject(err):resolve(result)))
}
export async function makeCredential(username:string,password:string):Promise<Credential>{
  const salt=randomBytes(16).toString('hex')
  return {username,salt,password_hash:(await derive(password,salt)).toString('hex'),algorithm}
}
export async function passwordMatches(password:string,stored:Credential|undefined) {
  // Unknown accounts perform the same derivation to reduce timing enumeration.
  const generated=await derive(password,stored?.salt??'00000000000000000000000000000000')
  const expected=Buffer.from(stored?.password_hash??'0'.repeat(64),'hex')
  return expected.length===generated.length && timingSafeEqual(expected,generated) && stored?.algorithm===algorithm
}
