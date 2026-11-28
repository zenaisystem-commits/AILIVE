/** Pure jurisdiction/category/operation check. This module grants no capabilities. */
const denied=reason=>{throw Object.assign(new Error(reason),{code:reason});};
/** Strict allowlist; no wildcards, inherited privileges or implicit inheritance. */
export function assertScopedOperation(grant,request){
 const validText=value=>typeof value==='string'&&value.length>0&&value!=='*'&&value.length<=128;
 if(!grant||!request||!validText(grant.jurisdictionId)||
   !validText(request.jurisdictionId)||request.jurisdictionId!==grant.jurisdictionId)
  denied('SCOPE_JURISDICTION_DENIED');
 if(!Array.isArray(grant.categories)||!grant.categories.every(validText)||
   !validText(request.category)||!grant.categories.includes(request.category))
  denied('SCOPE_CATEGORY_DENIED');
 if(!Array.isArray(grant.operations)||!grant.operations.every(validText)||
   !validText(request.operation)||!grant.operations.includes(request.operation))
  denied('SCOPE_OPERATION_DENIED');
 return true;
}
