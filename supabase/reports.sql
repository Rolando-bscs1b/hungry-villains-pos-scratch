-- Reporting uses the server-recorded posting date in the Philippine time zone.
create function public.sales_summary(p_start date,p_end date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;
begin
  if (select pos_private.staff_role()) is distinct from 'admin' then raise exception 'Admin permission required' using errcode='42501'; end if;
  if p_start is null or p_end is null or p_end<p_start or p_end-p_start>366 then raise exception 'Select a valid date range of at most 367 days'; end if;
  with filtered as (select * from public.sales where recorded_at>=p_start::timestamp at time zone 'Asia/Manila' and recorded_at<(p_end+1)::timestamp at time zone 'Asia/Manila'),
    totals as (select count(*) as orders,coalesce(sum(total_minor),0) as recorded,coalesce(sum(total_minor) filter(where review_status<>'pending'),0) as settled,coalesce(sum(total_minor) filter(where review_status='pending'),0) as pending,coalesce(sum(discount_minor),0) as discounts from filtered),
    methods as (select payment_method,count(*) as orders,coalesce(sum(total_minor),0) as total_minor from filtered group by payment_method),
    days as (select (recorded_at at time zone 'Asia/Manila')::date as day,count(*) as orders,coalesce(sum(total_minor),0) as total_minor from filtered group by day order by day desc)
  select to_jsonb(totals)||jsonb_build_object('methods',coalesce((select jsonb_agg(to_jsonb(methods)) from methods),'[]'::jsonb),'days',coalesce((select jsonb_agg(to_jsonb(days) order by day desc) from days),'[]'::jsonb)) into v_result from totals;
  return v_result;
end; $$;
revoke all on function public.sales_summary(date,date) from public,anon;
grant execute on function public.sales_summary(date,date) to authenticated;
