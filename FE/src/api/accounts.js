import { api } from './core'

export const login = (payload) => api('auth/login', 'POST', payload)
export const requestPasswordReset = (email) =>
  api('auth/forgot-password', 'POST', { email })
export const signup = (payload) => api('auth/signup', 'POST', payload)
export const listAccounts = (signal) => api('users', 'GET', undefined, signal)
export const updateAccount = (payload) =>
  api('users/save', 'POST', payload)
export const setAccountBanned = (email, banned) =>
  api('users/ban', 'POST', { email, banned })
export const deleteAccount = (email) =>
  api('users/' + encodeURIComponent(email), 'DELETE')
