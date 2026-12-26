// Runtime deploy metadata comes from Netlify's handler context, never a request header.
export function runtime(context,env,request){
 if(context?.deploy?.context!=='production'||context.deploy.published!==true||
  !env.SITE_ID||env.NELA_SITE_ID!==env.SITE_ID||
  !/^[a-z0-9-]+$/.test(env.SITE_NAME||'')||
  env.URL!=='https://'+env.SITE_NAME+'.netlify.app'||!env.APP_ORIGIN||env.APP_ORIGIN!=='https://'+env.NELA_APP_NAME+'.netlify.app'||!/^[a-z0-9-]+$/.test(env.NELA_APP_NAME||'')||
  (request && new URL(request.url).origin!==env.URL))return {};
 return env;
}
