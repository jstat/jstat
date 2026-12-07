var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.distribution');

require('../env.js');

suite.addBatch({
  'non-central-t cdf': {
    'topic': function() {
      return jStat;
    },
    // References from integrating the normal/chi-square definition at 80 digits.
    'includes the significant mass at large noncentralities': function(jStat) {
      assert.epsilon(1e-8, jStat.noncentralt.cdf(30, 10, 30),
                     0.44144845871683327229);
      assert.epsilon(1e-8, jStat.noncentralt.cdf(40, 10, 40),
                     0.44103535095081136139);
    },
    'reflects large negative noncentralities': function(jStat) {
      assert.epsilon(1e-8, jStat.noncentralt.cdf(-30, 10, -30),
                     1 - 0.44144845871683327229);
      assert.epsilon(1e-8, jStat.noncentralt.cdf(-40, 10, -40),
                     1 - 0.44103535095081136139);
    },
    'keeps large-noncentrality CDFs monotone and bounded': function(jStat) {
      [30, 40, -30, -40].forEach(function(ncp) {
        var previous = 0;
        for (var x = -100; x <= 100; x += 5) {
          var value = jStat.noncentralt.cdf(x, 10, ncp);
          assert.ok(value >= previous - 1e-10);
          assert.ok(value >= 0 && value <= 1);
          previous = value;
        }
      });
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
