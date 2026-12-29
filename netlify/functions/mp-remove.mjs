import { createMarketplaceRoutes } from '../../server/marketplace.mjs';
export default request => createMarketplaceRoutes().remove(request);
