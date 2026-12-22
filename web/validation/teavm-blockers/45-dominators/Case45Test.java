package org.teavm.common;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class Case45Test {
    @Test public void unreachablePredecessor() {
        GraphBuilder g = new GraphBuilder(5);
        g.addEdge(0, 1);
        g.addEdge(1, 0);
        g.addEdge(1, 4);
        g.addEdge(2, 3);
        g.addEdge(3, 4);
        var dom = GraphUtils.buildDominatorTree(g.build(), 2);
        assertEquals(3, dom.immediateDominatorOf(4));
        assertEquals(-1, dom.immediateDominatorOf(0));
        assertEquals(-1, dom.immediateDominatorOf(1));
    }
}
