var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.distribution');

require('../env.js');

suite.addBatch({
  'non-central-t inverse cdf': {
    'topic': function() {
      return jStat.noncentralt;
    },
    // Reference quantiles from scipy.stats.nct.ppf(p, df, nc).
    'handles both signs and fractional degrees of freedom': function(nct) {
      assert.epsilon(1e-7, nct.inv(0.95, 8, 2), 4.5624640445103575);
      assert.epsilon(1e-7, nct.inv(0.025, 3, -2), -8.842183588410695);
      assert.epsilon(1e-7, nct.inv(0.05, 5, 1), -0.7182832718763075);
      assert.epsilon(1e-7, nct.inv(0.8, 2.5, -0.5), 0.38919103221868423);
      assert.epsilon(1e-7, nct.inv(0.5, 28, 5), 5.049642613011823);
    },
    'expands the search interval for heavy tails': function(nct) {
      assert.epsilon(1e-4, nct.inv(0.999, 1, 2), 1602.5429969202783);
    },
    'supports distribution instances and vectors': function(nct) {
      var dist = nct(4, 1);
      var q = dist.inv([0.25, 0.75]).toArray();
      assert.epsilon(1e-7, q[0], 0.3414997723307988);
      assert.epsilon(1e-7, q[1], 1.9309334022414217);
      assert.epsilon(1e-7, dist.cdf(dist.inv(0.9)), 0.9);
    },
    'agrees with Student t at zero noncentrality': function(nct) {
      assert.equal(nct.inv(0.975, 9, 0), jStat.studentt.inv(0.975, 9));
    },
    'matches the CDF at zero and reflects negative quantiles': function(nct) {
      assert.equal(nct.inv(nct.cdf(0, 7, 1), 7, 1), 0);
      assert.epsilon(1e-7, nct.inv(0.1, 9, -2), -nct.inv(0.9, 9, 2));
    },
    'stops when the CDF cannot resolve the tail': function(nct) {
      assert.ok(Number.isNaN(nct.inv(0.99, 0.01, 1)));
      assert.ok(Number.isNaN(nct.inv(1e-20, 5, -1)));
    },
    'returns infinite endpoints and rejects invalid inputs': function(nct) {
      assert.strictEqual(nct.inv(0, 5, 1), -Infinity);
      assert.strictEqual(nct.inv(1, 5, 1), Infinity);
      assert.ok(Number.isNaN(nct.inv(-0.1, 5, 1)));
      assert.ok(Number.isNaN(nct.inv(1.1, 5, 1)));
      assert.ok(Number.isNaN(nct.inv(NaN, 5, 1)));
      assert.ok(Number.isNaN(nct.inv(0.5, 0, 1)));
      assert.ok(Number.isNaN(nct.inv(0.5, -1, 1)));
      assert.ok(Number.isNaN(nct.inv(0.5, 5, Infinity)));
      assert.ok(Number.isNaN(nct.inv(0.5, 5, NaN)));
      assert.ok(Number.isNaN(nct.inv(0.5, 5, null)));
    }
  },
  'non-central-t cdf': {
    'topic': function() {
      return jStat;
    },
    //Checked against R pt(x,df,ncp)
    'check cdf calculation': function(jStat) {
      var tol = 0.0000001;
        assert.epsilon(tol, jStat.noncentralt.cdf(-0.5, 3, 2), 0.007800301076444027);
        assert.epsilon(tol, jStat.noncentralt.cdf(0.5, 3, 2), 0.06547898556460677);
        assert.epsilon(tol, jStat.noncentralt.cdf(7, 3, 2), 0.9527511310481739);

        assert.epsilon(tol, jStat.noncentralt.cdf(23, 8, 25), 0.3084615014611897);
        assert.epsilon(tol, jStat.noncentralt.cdf(30, 8, 25), 0.695466162732754);

        assert.epsilon(tol, jStat.noncentralt.cdf(2, 28, 5), 0.001787373536766708);
        assert.epsilon(tol, jStat.noncentralt.cdf(8, 28, 5), 0.9790186262147481);
    },
    //Checked against R's dt(x, df, ncp)
    'check pdf calculation': function(jStat) {
      var tol = 0.0000001;
        assert.epsilon(tol, jStat.noncentralt.pdf(-0.5, 3, 2), 0.0159905834194889);
        assert.epsilon(tol, jStat.noncentralt.pdf(0.5, 3, 2), 0.1296653879954894);
        assert.epsilon(tol, jStat.noncentralt.pdf(7, 3, 2), 0.01796331192039574);

        assert.epsilon(tol, jStat.noncentralt.pdf(23, 8, 25), 0.06329514733502346);
        assert.epsilon(tol, jStat.noncentralt.pdf(30, 8, 25), 0.04088472607966773);

        assert.epsilon(tol, jStat.noncentralt.pdf(2, 28, 5), 0.006044279465609167);
        assert.epsilon(tol, jStat.noncentralt.pdf(8, 28, 5), 0.02883829067311495);

    }
  },
});

suite.export(module);
