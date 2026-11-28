import { handleTrackedRequest } from '../src/logger.js';

export default {
  fetch(request: Request): Promise<Response> {
    return handleTrackedRequest(request);
  },
};
