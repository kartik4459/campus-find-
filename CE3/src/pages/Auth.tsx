import { Login } from './Login'
import { Signup } from './Signup'

export function Auth({ register = false }: { register?: boolean }) {
  return register ? <Signup /> : <Login />
}
