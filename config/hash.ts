const hashConfig = {
  default: 'bcrypt' as const,

  list: {
    bcrypt: {
      driver: 'bcrypt' as const,
      rounds: 10,
    },
  },
}

export default hashConfig