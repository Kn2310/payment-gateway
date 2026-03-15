import Env from '@ioc:Adonis/Core/Env'
import Application from '@ioc:Adonis/Core/Application'

const driveConfig = {
  disk: Env.get('DRIVE_DISK', 'local') as 'local',

  disks: {
    local: {
      driver: 'local' as const,
      visibility: 'public' as const,
      root: Application.tmpPath('uploads'),
      basePath: '/uploads',
      serveFiles: true,
    },
  },
}

export default driveConfig