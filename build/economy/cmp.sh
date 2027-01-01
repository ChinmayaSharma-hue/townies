# The three towns a change is judged by: quiet 60, quiet 500, and a well-run 60. From the repo folder: sh build/economy/cmp.sh ENGINE_FOLDER
d=$(dirname "$0"); t=$(mktemp -d)
node $d/sim.mjs $1 '{"n":60,"months":84,"seeds":[11,12,13,14,15,16,17,18]}' > $t/1 & node $d/sim.mjs $1 '{"n":500,"months":60,"seeds":[11,12,13,14,15]}' > $t/2 & node $d/sim.mjs $1 '{"n":60,"months":60,"seeds":[11,12,13,14,15,16],"play":["climber","cheap","grow"]}' > $t/3 & wait
cat $t/1 $t/2 $t/3; rm -r $t
