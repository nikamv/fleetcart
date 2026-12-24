let accessToken = null;
let activeKitchenId = null;

export const setAccessToken = (t) => { accessToken = t; };
export const getAccessToken = () => accessToken;
export const setKitchenId = (id) => { activeKitchenId = id; };
export const getKitchenId = () => activeKitchenId;
