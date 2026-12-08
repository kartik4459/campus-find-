import { api } from './core'
import type { Student } from '../app/session'

export interface Account extends Student {
  studentId?: string
  department?: string
  banned?: boolean
}

export type Credentials = {
  email: string
  password: string
  studentId?: string
  department?: string
}
export type Registration = {
  username: string
  useremail: string
  userpassword: string
  contactPhone?: string
  studentId?: string
  department?: string
}

export const login = (payload: Credentials) => api<{ user: Account }>('auth/login', 'POST', payload)
export const requestPasswordReset = (email: string) =>
  api<{ message?: string }>('auth/forgot-password', 'POST', { email })
export const signup = (payload: Registration) => api<{ user: Account }>('auth/signup', 'POST', payload)
export const listAccounts = (signal?: AbortSignal) => api<{ users: Account[] }>('users', 'GET', undefined, signal)
export const updateAccount = (payload: Partial<Account> & { useremail: string }) =>
  api<{ user: Account }>('users/save', 'POST', payload)
export const setAccountBanned = (email: string, banned: boolean) =>
  api<{ email: string; banned: boolean }>('users/ban', 'POST', { email, banned })
export const deleteAccount = (email: string) =>
  api<{ message: string }>('users/' + encodeURIComponent(email), 'DELETE')
