import { Login } from './Login'
import { Signup } from './Signup'

export function Auth({ register = false }) {
  return register ? <Signup /> : <Login />
}
