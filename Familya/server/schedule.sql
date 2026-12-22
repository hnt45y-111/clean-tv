-- runs the clean-up every hour (pg_cron)
select cron.schedule('familya-purge', '23 * * * *', 'select public.familya_purge()');
