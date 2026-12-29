import { createMarketplaceRoutes } from '../../server/marketplace.mjs';
export default request => createMarketplaceRoutes().status(request);
