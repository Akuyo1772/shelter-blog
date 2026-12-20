export function categoryOptions(list){
 const custom=list.filter(post=>post.status!=='trash').map(post=>post.category).filter(Boolean)
 return [...new Set(['随笔','技术','小说','未分类',...custom])]
}
