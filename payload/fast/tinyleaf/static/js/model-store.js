import {credentialStore} from './credential-store.js?v=1';
export const {available,read:readModel,write:saveModel,clear:forgetModel,onForget}=credentialStore('ModelScope','everleaf-model-settings');
