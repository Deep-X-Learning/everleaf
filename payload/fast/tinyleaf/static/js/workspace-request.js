const workspace=globalThis.document?.documentElement?.dataset?.workspace;
// Session cookies are shared by tabs. Bind editor requests to the workspace that opened the page.
export function workspaceFetch(path, options={}){
  if(workspace && /^\/(api|account)\//.test(path)){
    const headers=new Headers(options.headers);
    headers.set('X-Workspace-Id',workspace);
    options={...options,headers};
  }
  return fetch(path,options);
}

export function bindWorkspace(xhr){
  if(workspace)xhr.setRequestHeader('X-Workspace-Id',workspace);
}
