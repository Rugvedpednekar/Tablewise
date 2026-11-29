/* Rebase billing-only drafts. An order changed by both registers requires review. */
var twOfflineReconcile=(function(){
 function orderStamp(order){
  return JSON.stringify(order,function(key,value){
   if(!value||Array.isArray(value)||typeof value!=="object")return value;
   return Object.fromEntries(Object.keys(value).sort().map(function(name){return [name,value[name]];}));
  });
 }
 function index(rows){return new Map((rows||[]).map(function(row){return [row.id,row];}));}
 function capture(snapshot){
  return {
   orders:Object.fromEntries((snapshot.orders||[]).map(function(order){return [order.id,orderStamp(order)];})),
   bills:(snapshot.bills||[]).map(function(bill){return bill.id;}),
   days:Object.fromEntries(Object.entries(snapshot.openDays||{}).map(function(entry){return [entry[0],entry[1].id];}))
  };
 }

 function merge(base,local,cloud){
  var remote=structuredClone(cloud),remoteOrders=index(remote.orders),localOrders=index(local.orders);
  if(Object.keys(base.orders).some(function(id){return !localOrders.has(id);}))return null;
  var changed=(local.orders||[]).filter(function(order){return base.orders[order.id]!==orderStamp(order);});
  var changedIds=new Set(changed.map(function(order){return order.id;}));
  var knownBills=new Set(base.bills),issued=(local.bills||[]).filter(function(bill){return !knownBills.has(bill.id);});
  var remoteBills=index(remote.bills);
  if(issued.some(function(bill){return remoteBills.has(bill.id)||!String(bill.number).startsWith("OFF-")||!changedIds.has(bill.checkoutOrderId);}))return null;

  for(var order of changed){
   var current=remoteOrders.get(order.id);
   if(!remote.restaurants.some(function(restaurant){return restaurant.id===order.restaurantId&&restaurant.active!==false;}))return null;
   if(current?base.orders[order.id]!==orderStamp(current):base.orders[order.id]!==undefined)return null;
   var otherOrders=[...remoteOrders.values()].filter(function(other){
    return other.id!==order.id&&other.restaurantId===order.restaurantId;
   });
   if(order.tableId&&order.status!=="void"&&otherOrders.some(function(other){
    return other.tableId===order.tableId&&other.status!=="void"&&!changedIds.has(other.id)&&
     (other.status==="open"||base.orders[other.id]!==orderStamp(other));
   }))return null;
   if(order.parcelSeq&&otherOrders.some(function(other){return other.parcelDayId===order.parcelDayId&&other.parcelSeq===order.parcelSeq;}))return null;
   remoteOrders.set(order.id,order);
  }
  for(var receipt of issued){
   var restaurantId=receipt.restaurantId,day=remote.openDays[restaurantId],localDay=local.openDays?.[restaurantId];
   if((remote.closings||[]).some(function(closing){
    return closing.restaurantId===restaurantId&&(closing.dayId===receipt.businessDayId||closing.day===receipt.businessDate);
   }))return null;
   if(day&&day.date!==receipt.businessDate)return null;
   if(!day){
    if(!localDay||localDay.date!==receipt.businessDate)return null;
    day=remote.openDays[restaurantId]=localDay;
   }
   remote.bills.push({...receipt,businessDayId:day.id});
  }
  for(var id of Object.keys(local.openDays||{})){
   var proposed=local.openDays[id];
   if(base.days[id]===proposed.id||remote.openDays[id])continue;
   if(!(remote.closings||[]).some(function(closing){return closing.restaurantId===id&&closing.day===proposed.date;})){
    remote.openDays[id]=proposed;
   }
  }
  remote.orders=[...remoteOrders.values()];
  remote.seq=Math.max(remote.seq,local.seq);
  return remote;
 }

 return {capture:capture,merge:merge,orderStamp:orderStamp};
})();
