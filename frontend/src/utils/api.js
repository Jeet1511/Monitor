async function request(endpoint,options={}) {
    const signal=options.signal||AbortSignal.timeout(20000);
    let response;
    try {
        response=await fetch(endpoint,{...options,signal,credentials:'same-origin',headers:{'Content-Type':'application/json',...options.headers}});
    } catch(error) { throw new Error(error.name==='TimeoutError'?'The API is taking too long. Please retry.':'Unable to connect to Hexatrix.'); }
    const json=response.headers.get('content-type')?.includes('application/json');
    const data=json?await response.json():{};
    if(!response.ok||!json){
        const error=new Error(data.message||data.errors?.[0]?.msg||'Service unavailable. Please retry.');
        error.status=response.status;throw error;
    }
    return data;
}
const write=(path,method,data)=>request(path,{method,...(data===undefined?{}:{body:JSON.stringify(data)})});
const query=params=>new URLSearchParams(params).toString();
export const authAPI={
    login:data=>write('/api/auth/login','POST',data),
    register:data=>write('/api/auth/register','POST',data),
    getMe:()=>request('/api/auth/me'),
    logout:()=>write('/api/auth/logout','POST')
};
export const adminAuthAPI={
    login:data=>write('/api/admin/login','POST',data),
    getMe:()=>request('/api/admin/me'),
    logout:()=>write('/api/admin/logout','POST')
};
export const websitesAPI={
    getAll:()=>request('/api/websites'),
    targets:()=>request('/api/websites/eligible-targets'),
    getOne:id=>request('/api/websites/'+id),
    history:(id,window)=>request('/api/websites/'+id+'/history?window='+window),
    publish:(id,enabled)=>write('/api/websites/'+id+'/public','POST',{enabled}),
    create:data=>write('/api/websites','POST',data),
    update:(id,data)=>write('/api/websites/'+id,'PUT',data),
    delete:id=>write('/api/websites/'+id,'DELETE'),
    ping:id=>write('/api/websites/'+id+'/ping','POST')
};
export const dashboardAPI={
    getStats:()=>request('/api/dashboard/stats'),
    getActivity:()=>request('/api/dashboard/activity')
};
export const profileAPI={
    get:()=>request('/api/profile'),
    update:data=>write('/api/profile','PUT',data),
    changePassword:data=>write('/api/profile/password','PUT',data),
    deleteAccount:password=>write('/api/profile','DELETE',{password})
};
export const operationsAPI={
    overview:()=>request('/api/admin/overview'),
    users:params=>request('/api/admin/users?'+query(params)),
    updateUser:(id,active)=>write('/api/admin/users/'+id,'PATCH',{active}),
    monitors:params=>request('/api/admin/monitors?'+query(params)),
    updateMonitor:(id,action)=>write('/api/admin/monitors/'+id,'PATCH',{action}),
    targets:()=>request('/api/admin/targets'),
    approveTarget:url=>write('/api/admin/targets','POST',{url,confirmed:true}),
    revokeTarget:id=>write('/api/admin/targets/'+id,'DELETE'),
    audit:params=>request('/api/admin/audit?'+query(params)),
    administrators:()=>request('/api/admin/administrators')
};
