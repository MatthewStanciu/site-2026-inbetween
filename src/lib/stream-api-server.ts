import { createStreamApi } from './stream-api';
import { streamEnv } from './stream-env';
import {
  getStreamEntries,
  getStreamEntry,
  createStreamEntry,
  updateStreamEntry,
  deleteStreamEntry,
} from './stream';

export const streamApi = createStreamApi(
  {
    list: getStreamEntries,
    get: getStreamEntry,
    create: createStreamEntry,
    update: updateStreamEntry,
    delete: deleteStreamEntry,
  },
  () => streamEnv('STREAM_API_TOKEN'),
);
