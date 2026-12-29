import { createMarketplaceRoutes } from '../../server/marketplace.mjs';
export default request => createMarketplaceRoutes().callback(request);
