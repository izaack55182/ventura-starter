import { randomBytes } from 'node:crypto'

export const generateSecret = () => randomBytes(32).toString('hex')
