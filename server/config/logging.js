// OAuth callbacks and hosted payment returns may include credentials in the query.
// The normal request log needs only the method and pathname, not cookies or bodies.
export function requestLog(request){
 const raw=String(request.url||request.raw?.url||'');
 return {method:request.method,path:raw.split(/[?#]/,1)[0]};
}
export const loggerOptions={
 serializers:{req:requestLog},
 redact:['req.headers.authorization','req.headers.cookie','res.headers["set-cookie"]','req.body','body','password','merchant_key','hash','JWT_SECRET','MONTYPAY_PASSWORD']
};
